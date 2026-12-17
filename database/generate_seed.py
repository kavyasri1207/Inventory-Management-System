"""Regenerates 02_seed_data.sql (random but reproducible: seed 42).  Run:  python generate_seed.py"""
import random
random.seed(42)
cats=["Electronics","Groceries","Stationery","Home & Kitchen","Personal Care"]
sups=[("TechSource Pvt Ltd","sales@techsource.in | +91 98100 11111",7,92),
("FreshFoods Distributors","orders@freshfoods.in | +91 98100 22222",3,96),
("PaperPlus Traders","hello@paperplus.in | +91 98100 33333",5,88),
("HomeEase Industries","supply@homeease.in | +91 98100 44444",14,85),
("GlobalCare Imports","import@globalcare.in | +91 98100 55555",21,78),
("QuickMart Wholesale","b2b@quickmart.in | +91 98100 66666",10,90)]
# name, category, supplier, price, lead, mean/day, std, stock, reserved, pattern
P=[("Wireless Mouse",1,1,799,7,12,3,160,6,"steady"),("USB-C Cable",1,1,299,7,25,6,230,10,"steady"),
("Bluetooth Speaker",1,1,2499,7,5,2,18,2,"steady"),("Phone Charger 20W",1,1,899,7,18,12,90,5,"fluct"),
("Laptop Stand",1,1,1299,10,2,1.5,400,0,"steady"),("Webcam HD",1,1,2199,7,3,1.5,60,0,"dead:76"),
("Basmati Rice 5kg",2,2,649,3,30,8,0,0,"steady"),("Olive Oil 1L",2,6,899,10,8,3,110,4,"steady"),
("Green Tea Box",2,2,249,3,10,4,150,0,"steady"),("Organic Honey 500g",2,6,399,10,4,2,35,0,"steady"),
("Instant Noodles Pack",2,2,120,3,45,20,500,20,"fluct"),("A4 Paper Ream",3,3,349,5,20,5,130,10,"steady"),
("Gel Pen Pack",3,3,99,5,35,10,900,0,"steady"),("Spiral Notebook",3,3,79,5,15,4,25,0,"steady"),
("Desk Organizer",3,3,499,5,1,1,200,0,"steady"),("Heavy Duty Stapler",3,3,449,5,2,1,45,0,"dead:70"),
("Non-stick Pan",4,4,1199,14,6,2.5,70,3,"steady"),("Mixer Grinder",4,4,3499,14,3,1.5,60,0,"steady"),
("Steel Water Bottle",4,4,599,14,14,4,400,0,"steady"),("Herbal Shampoo",5,5,349,21,9,3,100,0,"steady"),
("Face Wash",5,5,249,21,11,3.5,0,0,"steady"),("Sunscreen Lotion",5,5,449,21,7,2,220,0,"decline"),
("Hand Sanitizer 500ml",5,5,199,21,9,3,140,5,"grow")]
out=["USE dynamic_inventory;\n"]
out.append("INSERT INTO categories(category_name) VALUES "+",".join(f"('{c}')" for c in cats)+";")
out.append("INSERT INTO suppliers(supplier_name,contact_details,average_lead_time,reliability_score) VALUES\n"+",\n".join(f"('{n}','{c}',{l},{r})" for n,c,l,r in sups)+";")
out.append("INSERT INTO products(product_name,category_id,supplier_id,unit_price,lead_time_days,created_at) VALUES\n"+",\n".join(f"('{p[0]}',{p[1]},{p[2]},{p[3]},{p[4]},DATE_SUB(NOW(),INTERVAL 120 DAY))" for p in P)+";")
out.append("INSERT INTO inventory(product_id,available_quantity,reserved_quantity) VALUES\n"+",\n".join(f"({i+1},{p[7]},{p[8]})" for i,p in enumerate(P))+";")
rows=[]
for i,p in enumerate(P):
    pid=i+1; mean,sd,pat=p[5],p[6],p[9]
    for ago in range(90,0,-1):          # 90 completed days: yesterday ... 90 days ago
        m=mean
        if pat=="decline": m=mean*(1.7-1.5*(90-ago)/89)
        if pat=="grow":    m=mean*(0.35+1.3*(90-ago)/89)
        if pat.startswith("dead") and ago<int(pat.split(":")[1]): continue   # no sales in last N days
        if ago%7 in (5,6) and p[2]!=3: m*=1.25                                 # weekend uplift
        q=max(0,round(random.gauss(m,sd)))
        if pat=="fluct" and random.random()<0.12: q=int(m*3)                   # promo spikes
        if mean<=2 and random.random()<0.35: q=0                               # sparse items
        if q>0: rows.append(f"({pid},{q},DATE_SUB(CURDATE(),INTERVAL {ago} DAY),{p[3]})")
for k in range(0,len(rows),300):
    out.append("INSERT INTO sales(product_id,quantity_sold,sale_date,unit_price) VALUES\n"+",\n".join(rows[k:k+300])+";")
out.append("""INSERT INTO purchase_orders(supplier_id,order_date,expected_delivery_date,actual_delivery_date,status) VALUES
(1,DATE_SUB(CURDATE(),INTERVAL 40 DAY),DATE_SUB(CURDATE(),INTERVAL 33 DAY),DATE_SUB(CURDATE(),INTERVAL 32 DAY),'RECEIVED'),
(2,DATE_SUB(CURDATE(),INTERVAL 20 DAY),DATE_SUB(CURDATE(),INTERVAL 17 DAY),DATE_SUB(CURDATE(),INTERVAL 17 DAY),'RECEIVED'),
(3,DATE_SUB(CURDATE(),INTERVAL 15 DAY),DATE_SUB(CURDATE(),INTERVAL 10 DAY),DATE_SUB(CURDATE(),INTERVAL 9 DAY),'RECEIVED'),
(5,DATE_SUB(CURDATE(),INTERVAL 5 DAY),DATE_ADD(CURDATE(),INTERVAL 16 DAY),NULL,'PENDING'),
(2,DATE_SUB(CURDATE(),INTERVAL 1 DAY),DATE_ADD(CURDATE(),INTERVAL 2 DAY),NULL,'PENDING');
INSERT INTO purchase_order_items(purchase_order_id,product_id,ordered_quantity,received_quantity,unit_cost) VALUES
(1,1,200,200,480),(1,2,300,300,180),(2,9,200,200,150),(3,12,150,150,210),(3,14,200,200,45),
(4,20,120,0,210),(5,7,250,0,390);""")
open("02_seed_data.sql","w").write("\n".join(out)+"\n")
print(len(rows),"sales rows written")
