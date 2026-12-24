import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";

test("correct a receipt and issue without issuing twice", async () => {
  assert.equal(process.env.DATABASE_URL, "postgresql://edit_test@127.0.0.1:56382/edittest");
  const { prisma: db } = await import("@/lib/prisma");
  const { createSession } = await import("@/lib/session");
  const { stockEdit } = await import("@/services/stock-edit");
  const { getDailyStockMovementReport, parseDailyStockPeriod } = await import("@/lib/daily-stock-movement-report");
  const tag = randomUUID();
  try {
    const role = await db.role.upsert({ where: {name:"Super Admin"}, update:{}, create:{name:"Super Admin", isSystem:true} });
    const user = await db.user.create({ data: { username:tag, roleId:role.id } });
    const { token } = await createSession(user.id);
    await db.warehouse.upsert({where:{id:"default-warehouse"},update:{},create:{
      id:"default-warehouse",name:"Test",branch:{create:{name:tag}}
    }});
    const buyer = (fullName:string) => db.customer.create({data:{fullName,phone:randomUUID()}});
    const a = await buyer("Ahmed"), b = await buyer("Mohamed");
    const p = await db.product.create({ data: { name:tag } });
    const productId = p.id;
    const stock = await db.inventory.create({data:{productId,currentQuantity:53,defaultProductId:productId}});
    const quantity = async () => (await db.inventory.findUniqueOrThrow({where:{id:stock.id}})).currentQuantity;
    const receipt = await db.stockIn.create({data:{type:"NEW_STOCK",referenceNumber:tag,receivedById:user.id,
      items:{create:{productId,receivedQuantity:100}}},include:{items:true}});
    const issue = await db.stockOut.create({data:{type:"CUSTOMER",referenceNumber:tag,recordedById:user.id,
      customerId:a.id,items:{create:{productId,quantity:47}}},include:{items:true}});
    for (const incoming of [true,false]) {
      const type = incoming ? "STOCK_IN" : "STOCK_OUT";
      await db.stockMovement.create({ data:{productId,performedById:user.id,movementType:type,referenceType:type,
        direction:incoming?"IN":"OUT",referenceId:incoming?receipt.id:issue.id,quantity:incoming?100:47,
        stockBefore:incoming?0:100,stockAfter:incoming?100:53} });
    }
    const edit = async (n:number, incoming=false, version?:Date, target=productId) => {
      const doc = incoming?receipt:issue;
      const current = incoming?await db.stockIn.findUniqueOrThrow({where:{id:doc.id}}):await db.stockOut.findUniqueOrThrow({where:{id:doc.id}});
      return stockEdit(incoming?"STOCK_IN":"STOCK_OUT")(new NextRequest("http://localhost/edit", {
        method:"POST", headers:{cookie:"store_session="+token},
        body:JSON.stringify({updatedAt:version??current.updatedAt,reason:"Wrong entry",customerId:incoming?null:b.id,
          items:[{id:doc.items[0].id,productId:target,quantity:n}]})
      }),{params:Promise.resolve({id:doc.id})});
    };
    const ok = async (res:Response) => assert.equal(res.status,200,await res.text());
    await ok(await edit(47));
    assert.equal(await quantity(),53);
    assert.equal((await db.stockOut.findUniqueOrThrow({where:{id:issue.id}})).customerId,b.id);
    assert.equal(await db.stockMovement.count({where:{referenceId:issue.id}}),1);
    assert.equal((await edit(50,false,issue.updatedAt)).status,409);
    await ok(await edit(50)); assert.equal(await quantity(),50);
    await ok(await edit(52)); assert.equal(await quantity(),48);
    const { getStockBalance } = await import("@/services/stock-calculation.service");
    const hold = await db.reservation.create({data:{referenceNumber:randomUUID(),customerId:a.id,createdById:user.id,
      items:{create:{productId,quantity:10}}}});
    for (const [old, before, direction, units] of [[52,38,"IN",2],[49,41,"OUT",1]] as const) {
      if (old === 49) await ok(await edit(49));
      assert.equal((await getStockBalance(productId)).availableQuantity,before);
      const filter = {referenceId:issue.id,referenceType:"STOCK_OUT" as const,productId};
      const previous = await db.stockMovement.count({where:filter});
      await ok(await edit(50));
      const balance = await getStockBalance(productId);
      assert.deepEqual([balance.currentQuantity,balance.reservedQuantity,balance.availableQuantity],[50,10,40]);
      const saved = await db.stockOut.findUniqueOrThrow({where:{id:issue.id},include:{items:true}});
      assert.deepEqual([saved.referenceNumber,saved.customerId,saved.items[0].quantity],[tag,b.id,50]);
      assert.equal(await db.stockMovement.count({where:filter}),previous+1);
      const last = await db.stockMovement.findFirstOrThrow({where:filter,orderBy:{revision:"desc"}});
      assert.deepEqual([last.direction,last.quantity],[direction,units]);
    }
    await db.reservation.update({where:{id:hold.id},data:{status:"CANCELLED"}});
    assert.equal((await edit(101)).status,409);
    assert.equal((await edit(49,true)).status,409);
    await ok(await edit(95,true)); assert.equal(await quantity(),45);
    const rows = await getDailyStockMovementReport(parseDailyStockPeriod(new URLSearchParams())!);
    const day = rows.find(r=>r.id===productId)!.days[0];
    assert.deepEqual([day.received,day.stockOut,day.closingBalance],[95,50,45]);
    const { dashboardMovements,businessMovement } = await import("@/lib/business-movement");
    const chart = (await dashboardMovements(new Date(0))).map(businessMovement);
    assert.ok(chart.some(m=>m.direction==="OUT" && m.quantity===-2));
    const version = (await db.stockOut.findUniqueOrThrow({where:{id:issue.id}})).updatedAt;
    const pair = await Promise.all([edit(51,false,version),edit(51,false,version)]);
    assert.deepEqual(pair.map(r=>r.status).sort(),[200,409]);
    assert.equal(await quantity(),44);
    const other = await db.product.create({data:{name:randomUUID()}});
    const second = await db.inventory.create({data:{productId:other.id,currentQuantity:10,defaultProductId:other.id}});
    assert.equal((await edit(51,false,undefined,other.id)).status,409);
    assert.equal(await quantity(),44);
    await ok(await edit(5,false,undefined,other.id));
    assert.equal(await quantity(),95);
    assert.equal((await db.inventory.findUniqueOrThrow({where:{id:second.id}})).currentQuantity,5);

    const request = (body:object) => new NextRequest("http://localhost/edit",{
      method:"POST",headers:{cookie:"store_session="+token},body:JSON.stringify(body)
    });
    const context = (id:string)=>({params:Promise.resolve({id})});
    const dispatch = await db.stockOut.create({data:{referenceNumber:randomUUID(),type:"TRANSFER_OUT",transferStatus:"DISPATCHED",
      sourceWarehouseId:"default-warehouse",recordedById:user.id,items:{create:{productId:other.id,quantity:2}}},include:{items:true}});
    await db.inventory.update({where:{id:second.id},data:{currentQuantity:3}});
    await db.stockMovement.create({data:{productId:other.id,referenceType:"STOCK_OUT",referenceId:dispatch.id,movementType:"STOCK_OUT",
      direction:"OUT",quantity:2,stockBefore:5,stockAfter:3,performedById:user.id}});
    await ok(await stockEdit("STOCK_OUT")(request({customerId:null,updatedAt:dispatch.updatedAt,reason:"Transfer count",
      items:[{id:dispatch.items[0].id,productId:other.id,quantity:1}]}),context(dispatch.id)));
    assert.equal((await db.inventory.findUniqueOrThrow({where:{id:second.id}})).currentQuantity,4);
    const linked = await db.reservation.create({data:{referenceNumber:tag,customerId:b.id,createdById:user.id,status:"COMPLETED",
      items:{create:{productId:other.id,quantity:5}}}});
    await db.activityLog.create({data:{referenceId:linked.id,referenceType:"RESERVATION",module:"RESERVATION",action:"UPDATE",
      description:"Completed",userId:user.id,newData:{stockOutId:issue.id,status:"COMPLETED"}}});
    await ok(await edit(6,false,undefined,other.id));
    assert.equal((await db.reservationItem.findFirstOrThrow({where:{reservationId:linked.id}})).quantity,6);
    const reservationRoute=await import("@/app/api/v1/reservations/[id]/route");
    const result=await reservationRoute.GET(request({}),context(linked.id));
    assert.equal((await result.json()).data.stockOutId,issue.id);
    const active=await db.reservation.create({data:{referenceNumber:randomUUID(),customerId:a.id,createdById:user.id,
      items:{create:{productId,quantity:10}}}});
    await ok(await reservationRoute.PATCH(request({updatedAt:active.updatedAt,reason:"Wrong customer",customerId:b.id,
      items:[{productId,quantity:94}]}),context(active.id)));
    assert.equal((await db.reservation.findUniqueOrThrow({where:{id:active.id}})).customerId,b.id);
    assert.equal((await edit(92,true)).status,409);
    assert.equal(await quantity(),95);
    const staff=async()=>db.deliveryStaff.create({data:{fullName:randomUUID(),phone:randomUUID()}});
    const first=await staff(),secondStaff=await staff();
    const delivery=await db.delivery.create({data:{referenceNumber:tag,stockOutId:issue.id,deliveryStaffId:first.id}});
    const assign=await import("@/app/api/v1/deliveries/[id]/edit/route");
    await ok(await assign.POST(request({updatedAt:delivery.updatedAt,deliveryStaffId:secondStaff.id,reason:"New driver"}),context(delivery.id)));
    assert.equal((await db.delivery.findUniqueOrThrow({where:{id:delivery.id}})).deliveryStaffId,secondStaff.id);
    const {editApproved}=await import("@/services/edit-approved");
    const adj=await db.adjustment.create({data:{referenceNumber:tag,status:"APPROVED",direction:"INCREASE",reason:"Test",
      createdById:user.id,approvedById:user.id,approvedAt:new Date(),items:{create:{productId,quantity:5}}},include:{items:true}});
    await db.inventory.update({where:{id:stock.id},data:{currentQuantity:100}});
    await db.stockMovement.create({data:{productId,referenceType:"ADJUSTMENT",referenceId:adj.id,movementType:"ADJUSTMENT_IN",
      direction:"IN",quantity:5,stockBefore:95,stockAfter:100,performedById:user.id}});
    await ok(await editApproved("ADJUSTMENT")(request({customerId:null,updatedAt:adj.updatedAt,reason:"Count error",
      items:[{id:adj.items[0].id,productId,quantity:3}]}),context(adj.id)));
    assert.equal(await quantity(),98);
    const count=await db.stockVerification.create({data:{referenceNumber:tag,status:"APPROVED",createdById:user.id,
      approvedById:user.id,approvedAt:new Date(),items:{create:{productId,systemQuantity:98,physicalQuantity:98,difference:0}}},include:{items:true}});
    await ok(await editApproved("STOCK_VERIFICATION")(request({customerId:null,updatedAt:count.updatedAt,reason:"Count error",
      items:[{id:count.items[0].id,productId,quantity:97}]}),context(count.id)));
    assert.equal(await quantity(),97);
    assert.equal((await edit(99,true)).status,409);
  } finally { await db.$disconnect(); }
});
