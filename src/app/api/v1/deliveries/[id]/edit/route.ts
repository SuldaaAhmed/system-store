import { requireDraftInvoice } from "@/services/invoice-group";
import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission } from "@/lib/permission-guard";
import { prisma } from "@/lib/prisma";

export async function POST(request:NextRequest,context:{params:Promise<{id:string}>}) {
  const auth=await requirePermission(request,"deliveries.update_status");
  if(auth.response || !auth.user) return auth.response;
  const userId=auth.user.id;
  const {id}=await context.params;
  const body=z.object({deliveryStaffId:z.string().min(1),reason:z.string().trim().min(3).max(500),updatedAt:z.iso.datetime()}).strict()
    .safeParse(await request.json().catch(()=>null));
  if(!body.success) return NextResponse.json({success:false,message:"Select staff and enter a reason."},{status:400});
  const {deliveryStaffId,reason,updatedAt}=body.data;
  try {
    await prisma.$transaction(async tx=>{
      const delivery=await tx.delivery.findUniqueOrThrow({where:{id,updatedAt:new Date(updatedAt)}});
      await requireDraftInvoice(tx, id);
      if(delivery.deliveryStaffId===deliveryStaffId) throw new Error("Unchanged");
      await tx.deliveryStaff.findUniqueOrThrow({where:{id:deliveryStaffId,status:"ACTIVE"}});
      await tx.delivery.update({where:{id,updatedAt:delivery.updatedAt},data:{deliveryStaffId}});
      await tx.activityLog.create({data:{action:"UPDATE",module:"DELIVERY",userId,referenceType:"DELIVERY",referenceId:id,
        description:"Corrected staff on "+delivery.referenceNumber+": "+reason,
        oldData:{deliveryStaffId:delivery.deliveryStaffId},newData:{deliveryStaffId,reason}}});
    },{isolationLevel:"Serializable"});
    return NextResponse.json({success:true,data:{id}});
  } catch {
    return NextResponse.json({success:false,message:"Reload the delivery and choose a different active staff member."},{status:409});
  }
}
