import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permission-guard";
import { getStockBalance } from "./stock-calculation.service";

const schema = z.object({
  updatedAt:z.iso.datetime(), customerId:z.null(), reason:z.string().trim().min(3).max(500),
  items:z.array(z.object({id:z.string(),productId:z.string(),quantity:z.number().int().min(0).max(2147483647)})).min(1)
}).strict();
class Conflict extends Error {}

export function editApproved(kind:"ADJUSTMENT"|"STOCK_VERIFICATION") {
  return async (request:NextRequest, context:{params:Promise<{id:string}>}) => {
    const count = kind === "STOCK_VERIFICATION";
    const auth = await requirePermission(request,count?"stock_verification.complete":"adjustments.approve");
    if (auth.response || !auth.user) return auth.response;
    const userId = auth.user.id;
    const {id} = await context.params;
    const input = schema.safeParse(await request.json().catch(()=>null));
    if (!input.success) return NextResponse.json({success:false,message:"Check quantities and correction reason."},{status:400});
    const {updatedAt,reason,items} = input.data;
    try {
      await prisma.$transaction(async tx=>{
        const adjustment = count ? null : await tx.adjustment.findUnique({where:{id},include:{items:true}});
        const doc = adjustment ?? (count ? await tx.stockVerification.findUnique({where:{id},include:{items:true}}) : null);
        if (!doc || !doc.approvedAt || doc.status!=="APPROVED" || doc.updatedAt.toISOString()!==updatedAt ||
            doc.items.length!==items.length) throw new Conflict("Reload the approved document.");
        const where = {id,updatedAt:doc.updatedAt,status:"APPROVED" as const};
        const data = {updatedAt:new Date(Math.max(Date.now(),doc.updatedAt.getTime()+1))};
        const claimed = count ? await tx.stockVerification.updateMany({where,data}) : await tx.adjustment.updateMany({where,data});
        if (!claimed.count) throw new Conflict("Another user changed the document.");
        const changes:Record<string,number> = {};
        const warehouseId = "default-warehouse";
        for (const old of doc.items) {
          const line = items.find(i=>i.id===old.id && i.productId===old.productId);
          if (!line || (!count && !line.quantity)) throw new Conflict("Keep each approved product and correct its quantity.");
          const previous = "quantity" in old ? old.quantity : old.physicalQuantity;
          const sign = adjustment?.direction==="DECREASE"?-1:1;
          const delta = sign*(line.quantity-previous);
          if (!delta) continue;
          const productId = old.productId;
          const history = await tx.stockMovement.findMany({where:{referenceType:kind,referenceId:id,productId}});
          const net = history.reduce((sum,m)=>sum+(m.direction==="IN"?m.quantity:-m.quantity),0);
          const expected = "quantity" in old ? sign*previous : previous-old.systemQuantity;
          if (net!==expected || history.some(m=>m.warehouseId!==warehouseId)) throw new Conflict("Movement history requires reconciliation.");
          if (await tx.stockVerificationItem.findFirst({where:{productId,
            ...(count?{verificationId:{not:id}}:{}),verification:{status:"APPROVED",approvedAt:{gte:doc.approvedAt}}}}))
            throw new Conflict("A later stock count must be reconciled first.");
          const balance = await getStockBalance(productId,tx);
          const stockBefore = balance.currentQuantity;
          const stockAfter = stockBefore+delta;
          if (-delta>balance.availableQuantity || stockAfter>2147483647) throw new Conflict("Insufficient available stock or quantity outside limits.");
          const changed = await tx.inventory.updateMany({where:{productId,warehouseId,currentQuantity:stockBefore,product:{status:"ACTIVE"}},data:{currentQuantity:stockAfter}});
          if (!changed.count) throw new Conflict("Inventory changed or product unavailable.");
          await tx.stockMovement.create({data:{warehouseId,referenceType:kind,referenceId:id,productId,
            revision:1+Math.max(0,...history.map(m=>m.revision)),quantity:Math.abs(delta),stockBefore,stockAfter,
            direction:delta>0?"IN":"OUT",movementType:delta>0?"ADJUSTMENT_IN":"ADJUSTMENT_OUT",
            performedById:userId,note:"Correction "+doc.referenceNumber+": "+reason}});
          if ("quantity" in old) await tx.adjustmentItem.update({where:{id:old.id},data:{quantity:line.quantity}});
          else await tx.stockVerificationItem.update({where:{id:old.id},data:{physicalQuantity:line.quantity,difference:line.quantity-old.systemQuantity}});
          changes[productId]=delta;
        }
        if (!Object.keys(changes).length) throw new Conflict("No quantity changed.");
        await tx.activityLog.create({data:{userId,action:"UPDATE",module:kind,referenceType:kind,referenceId:id,
          description:"Corrected approved "+doc.referenceNumber+": "+reason,oldData:JSON.parse(JSON.stringify(doc)),
          newData:{items,changes,reason,updatedAt:data.updatedAt.toISOString()}}});
      },{isolationLevel:"Serializable"});
      return NextResponse.json({success:true,data:{id}});
    } catch(e) {
      if (!(e instanceof Conflict)) console.error("Approved correction failed",e);
      return NextResponse.json({success:false,message:e instanceof Conflict?e.message:"Unable to correct record. Reload and check inventory."},{status:409});
    }
  };
}
