"""Run against the lab VM. Leaves one completed order for audit."""
import json
import ssl
from urllib.request import Request, urlopen
from urllib.error import HTTPError

tls = ssl.create_default_context(cafile="/etc/orderops/ca.crt")


def call(method, path, data=None, expected=200):
    req = Request("https://orderops.lab" + path, method=method,
                  data=json.dumps(data).encode() if data is not None else None,
                  headers={"Content-Type": "application/json"})
    try:
        response = urlopen(req, context=tls, timeout=12)
    except HTTPError as exc:
        response = exc
    with response:
        print(method, path, response.status)
        if response.status != expected:
            raise RuntimeError(response.read()[:300])
        body = response.read()
        if body and response.headers.get_content_type().endswith("json"):
            return json.loads(body)


assert call("GET", "/actuator/health")["status"] == "UP"
call("GET", "/swagger-ui/index.html")
assert "/orders" in call("GET", "/v3/api-docs")["paths"]
for collection, fields in [("/customers", {}), ("/materials", {"price": 120})]:
    key = call("POST", collection, dict(fields, name="QA"))
    path = f"{collection}/{key}"
    call("PUT", path, dict(fields, name="QA2"))
    assert any(x["id"] == key and x["name"] == "QA2" for x in call("GET", collection))
    call("DELETE", path)
    assert all(x["id"] != key for x in call("GET", collection))

for q in [0, -1, 2]:
    order = call("POST", "/orders", {"customerId": 1, "items": [
        {"materialId": 1, "quantity": q}, {"materialId": 2, "quantity": 3}]},
        400 if q <= 0 else 200)
path = f"/orders/{order}"
change = path + "/status?status="
call("PATCH", change + "COMPLETED", expected=400)
flow = ["DRAFT", "CONFIRMED", "DELIVERED", "COMPLETED"]
for state in flow[1:]:
    call("PATCH", change + state)
call("PATCH", change + "CANCELLED", expected=400)
data = call("GET", path)
assert data["total"] == 800 and data["status"] == "COMPLETED"
assert [x["status"] for x in data["history"]] == flow
print("PASS", order, data["total"])
