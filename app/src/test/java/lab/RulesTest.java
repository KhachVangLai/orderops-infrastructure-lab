package lab;

import static lab.OrderOps.Status.*;
import static org.junit.jupiter.api.Assertions.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.math.BigDecimal;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"})
class RulesTest {
    @Autowired OrderOps api;
    @Autowired JdbcTemplate db;
    @BeforeEach void fixture() {
        for (String t : List.of("order_status_history","sales_order_items","sales_orders","customers","materials"))
            db.update("delete from "+t);
        db.update("insert into customers values(1,'An')");
        db.update("insert into materials values(1,'Tea',2.5)");
        db.update("insert into sales_orders(id,customer_id) values(1,1)");
        db.update("insert into sales_order_items(order_id,material_id,quantity,price) values(1,1,2,2.5),(1,1,3,1)");
    }
    @Test void filterOrders() {
        assertEquals(1L,api.orders("AN",DRAFT,0).get("count"));
        assertEquals(1L,api.orders("1",null,0).get("count"));
        assertEquals(0L,api.orders("An",COMPLETED,0).get("count"));
        assertTrue(((List<?>)api.orders("",null,1).get("rows")).isEmpty());
    }
    @Test void quantity() {
        for (int q : List.of(0,-1))
            assertThrows(ResponseStatusException.class,()->api.create(new OrderOps.Draft(1,List.of(new OrderOps.Item(1,q)))));
    }
    @Test void empty() {
        db.update("delete from sales_order_items");
        assertThrows(ResponseStatusException.class,()->api.change(1,CONFIRMED));
    }
    @Test void completed() {
        api.change(1,CONFIRMED);
        api.change(1,DELIVERED);
        api.change(1,COMPLETED);
        for (var s : OrderOps.Status.values())
            assertThrows(ResponseStatusException.class,()->api.change(1,s));
    }
    @Test void transitions() {
        assertThrows(ResponseStatusException.class,()->api.change(1,DELIVERED));
        api.change(1,CONFIRMED);
        api.change(1,CANCELLED);
        assertThrows(ResponseStatusException.class,()->api.change(1,CONFIRMED));
    }
    @Test void total() {
        assertEquals(0,new BigDecimal("8").compareTo((BigDecimal)api.display(1).get("total")));
    }
    @Test void atomicHistory() {
        db.execute("alter table order_status_history add constraint reject_change check(status <> 'CANCELLED')");
        try {
            assertThrows(org.springframework.dao.DataIntegrityViolationException.class,()->api.change(1,CANCELLED));
            assertEquals("DRAFT",api.display(1).get("status"));
        } finally { db.execute("alter table order_status_history drop constraint reject_change"); }
        api.change(1,CANCELLED);
        assertEquals("CANCELLED",db.queryForObject("select status from order_status_history",String.class));
    }
}
