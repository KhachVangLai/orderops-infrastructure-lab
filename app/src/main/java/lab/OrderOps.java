package lab;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import java.math.BigDecimal;
import java.util.*;

@SpringBootApplication
@RestController
public class OrderOps {
    public static void main(String[] args) { SpringApplication.run(OrderOps.class, args); }
    private final JdbcTemplate db;
    public OrderOps(JdbcTemplate db) { this.db = db; }

    public record Customer(String name) {}
    public record Material(String name, BigDecimal price) {}
    public record Item(long materialId, int quantity) {}
    public record Draft(long customerId, List<Item> items) {}
    public enum Status { DRAFT, CONFIRMED, DELIVERED, COMPLETED, CANCELLED }

    private void require(boolean valid) {
        if (!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }
    private void found(int count) {
        if (count == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public void conflict() {}

    private String name(String s) {
        require(s != null && !s.isBlank() && s.length() <= 120);
        return s.trim();
    }
    private BigDecimal price(Material m) {
        require(m.price != null && m.price.signum() >= 0 && m.price.scale() <= 2);
        return m.price;
    }
    @GetMapping("/customers")
    public List<?> customers() { return db.queryForList("select * from customers order by id"); }
    @PostMapping("/customers")
    public long customer(@RequestBody Customer c) {
        return db.queryForObject("insert into customers(name) values(?) returning id", Long.class,name(c.name));
    }
    @PutMapping("/customers/{id}")
    public void updateCustomer(@PathVariable long id,@RequestBody Customer c) {
        found(db.update("update customers set name=? where id=?",name(c.name),id));
    }
    @DeleteMapping("/customers/{id}")
    public void deleteCustomer(@PathVariable long id) { found(db.update("delete from customers where id=?",id)); }
    @GetMapping("/materials")
    public List<?> materials() { return db.queryForList("select * from materials order by id"); }
    @PostMapping("/materials")
    public long material(@RequestBody Material m) {
        return db.queryForObject("insert into materials(name,price) values(?,?) returning id",Long.class,name(m.name),price(m));
    }
    @PutMapping("/materials/{id}")
    public void updateMaterial(@PathVariable long id,@RequestBody Material m) {
        found(db.update("update materials set name=?,price=? where id=?",name(m.name),price(m),id));
    }
    @DeleteMapping("/materials/{id}")
    public void deleteMaterial(@PathVariable long id) { found(db.update("delete from materials where id=?",id)); }

    @PostMapping("/orders")
    @Transactional
    public long create(@RequestBody Draft draft) {
        validate(draft);
        long id = db.queryForObject("insert into sales_orders(customer_id) values(?) returning id",Long.class,draft.customerId);
        for (Item i : draft.items)
            found(db.update("insert into sales_order_items(order_id,material_id,quantity,price) select ?,id,?,price from materials where id=?",
                    id,i.quantity,i.materialId));
        history(id,Status.DRAFT);
        return id;
    }
    void validate(Draft draft) {
        require(draft.items != null && draft.items.stream().allMatch(i -> i != null && i.quantity > 0));
    }
    @GetMapping("/orders")
    @Transactional(readOnly=true, isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String,Object> orders(@RequestParam(defaultValue="") String q,
            @RequestParam(required=false) Status status, @RequestParam(defaultValue="0") int page) {
        require(page >= 0 && q.length() <= 120);
        String term = q.trim().toLowerCase(Locale.ROOT);
        String state = status == null ? "" : status.name();
        String filter = """
                from sales_orders o join customers c on c.id=o.customer_id
                where (?='' or o.status=?) and
                (?='' or cast(o.id as varchar)=? or position(? in lower(c.name))>0)
                """;
        long count = db.queryForObject("select count(*) " + filter, Long.class,state,state,term,term,term);
        var rows = db.queryForList("""
                select o.id,o.status,o.created_at,c.name as customer,
                  (select coalesce(sum(price*quantity),0) from sales_order_items where order_id=o.id) as total
                """ + filter + " order by o.id desc limit 12 offset ?",state,state,term,term,term,12L*page);
        return Map.of("rows",rows,"count",count);
    }

    @GetMapping("/orders/{id}")
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Map<String,Object> display(@PathVariable long id) {
        var rows = db.queryForList("select * from sales_orders where id=?",id);
        found(rows.size());
        var result = rows.getFirst();
        result.put("items",db.queryForList("select * from sales_order_items where order_id=? order by id",id));
        result.put("total",db.queryForObject("select coalesce(sum(price*quantity),0) from sales_order_items where order_id=?",BigDecimal.class,id));
        result.put("history",db.queryForList("select status,changed_at from order_status_history where order_id=? order by id",id));
        return result;
    }
    @PatchMapping("/orders/{id}/status")
    @Transactional
    public void change(@PathVariable long id,@RequestParam Status status) {
        var rows = db.queryForList("select status from sales_orders where id=? for update",String.class,id);
        found(rows.size());
        require(switch(Status.valueOf(rows.getFirst())) {
            case DRAFT -> status == Status.CANCELLED || (status == Status.CONFIRMED &&
                db.queryForObject("select count(*) from sales_order_items where order_id=?",Long.class,id)>0);
            case CONFIRMED -> status == Status.DELIVERED || status == Status.CANCELLED;
            case DELIVERED -> status == Status.COMPLETED;
            default -> false;
        });
        db.update("update sales_orders set status=? where id=?",status.name(),id);
        history(id,status);
    }
    private void history(long id,Status status) {
        db.update("insert into order_status_history(order_id,status) values(?,?)",id,status.name());
    }
}
