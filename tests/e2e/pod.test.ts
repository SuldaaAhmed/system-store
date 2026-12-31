import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";

test("signature stays inside the supplied invoice area and adds no outline", async () => {
 process.env.DATABASE_URL ??= "postgresql://fixture:fixture@127.0.0.1:1/unused";
 const { makePod } = await import("@/services/pod");
 const { defaultPodSignatureBox } = await import("@/services/pod-template");
 const { PDFDocument, PDFRawStream, decodePDFRawStream } = await import("pdf-lib");
 const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5ZkAAAAASUVORK5CYII=";
 const result = await makePod(png, png);
 const pdf = await PDFDocument.load(result.final);
 const page = pdf.getPage(0);
 const contents = page.node.Contents() as import("pdf-lib").PDFArray;
 const commands = Buffer.from(decodePDFRawStream(contents.lookup(0, PDFRawStream)).decode()).toString();
 const transforms = [...commands.matchAll(/([\d.e+-]+) 0 0 ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+) cm/g)];
 assert.equal((commands.match(/ Do/g) ?? []).length, 2);
 assert.doesNotMatch(commands, /\bre\b|\bRG\b/);
 const matrix = transforms.at(-1);
 assert.ok(matrix);
 // pdf-lib emits scale and translation separately, so inspect the signature translation.
 const signatureCommands = commands.split("Q")[1];
 const translations = [...signatureCommands.matchAll(/1 0 0 1 ([\d.e+-]+) ([\d.e+-]+) cm/g)];
 const translation = translations[0];
 assert.ok(translation);
 const x = Number(translation[1]), y = Number(translation[2]);
 assert.ok(x >= defaultPodSignatureBox.x && x <= defaultPodSignatureBox.x + defaultPodSignatureBox.width);
 assert.ok(y >= 1 - defaultPodSignatureBox.y - defaultPodSignatureBox.height - 0.00001);
 assert.ok(y <= 1 - defaultPodSignatureBox.y);
});
const url = process.env.POD_TEST_DATABASE_URL;
if (url) {
 assert.equal(new URL(url).hostname, "127.0.0.1");
 process.env.DATABASE_URL = url;
}
test("POD assignment, permissions, signed document and duplicate submission", { skip: !url }, async t => {
 const { prisma } = await import("@/lib/prisma");
 const { createSession } = await import("@/lib/session");
 const officers = await import("@/app/api/v1/pod/officers/route");
 const template = await import("@/app/api/v1/pod/template/route");
 const pod = await import("@/app/api/v1/deliveries/[id]/pod/route");
 const inbox = await import("@/app/api/v1/pod/route");
 const cash = await import("@/app/api/v1/stock-out/cash-customer/route");
 const readiness = await import("@/app/api/v1/deliveries/[id]/invoice-ready/route");
 const status = await import("@/app/api/v1/deliveries/[id]/status/route");
 const { invoiceView } = await import("@/services/invoice-group");
 const { PDFDocument } = await import("pdf-lib");
 t.after(() => prisma.$disconnect());
 const role = await prisma.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
 const user = await prisma.user.create({ data: { roleId: role.id } });
 const admin = (await createSession(user.id)).token;
 const officerRole = await prisma.role.findUniqueOrThrow({ where: { name: "Invoice Officer" } });
 const member = await prisma.user.create({ data: { roleId: officerRole.id } });
 const other = await prisma.user.create({ data: { roleId: officerRole.id } });
 const token = (await createSession(member.id)).token;
 const otherToken = (await createSession(other.id)).token;
 const request = (path: string, token: string, body?: object, method = body ? "POST" : "GET") => new NextRequest("http://localhost/api/v1/" + path, {
   method, headers: { cookie: "store_session=" + token, "Idempotency-Key": randomUUID() }, body: body && JSON.stringify(body),
 });
 assert.equal((await officers.POST(request("pod/officers", admin, { userId: member.id, fullName: "Officer", phone: "0100", active: true })))?.status, 200);
 const officer = await prisma.invoiceOfficer.findUniqueOrThrow({ where: { userId: member.id } });
 const driver = await prisma.deliveryStaff.create({ data: { fullName: "Driver", phone: "0100" } });
 const sales = await prisma.sales.create({ data: { name: "Sales" } });
 const product = await prisma.product.create({ data: { name: randomUUID() } });
 const inventory = await prisma.inventory.create({ data: { productId: product.id, defaultProductId: product.id, currentQuantity: 300 } });
 const invoiceNumber = randomUUID();
 const issueBody = {
   salesId: sales.id, productId: product.id, quantity: 50, invoiceNumber, cashCustomerName: "Ahmed",
   deliveryStaffId: driver.id, invoiceOfficerId: officer.id,
 };
 const issue = await cash.POST(request("stock-out/cash-customer", admin, issueBody));
 assert.equal(issue?.status, 201);
 const order = (await issue!.json()).data;
 const delivery = await prisma.delivery.findUniqueOrThrow({ where: { stockOutId: order.id } });
 assert.equal(delivery.invoiceOfficerId, officer.id);
 assert.equal((await inbox.GET(request("pod", otherToken)))?.status, 200);
 assert.equal((await (await inbox.GET(request("pod", otherToken)))!.json()).data.length, 0);
 const context = { params: Promise.resolve({ id: delivery.id }) };
 assert.equal((await pod.GET(request("pod", otherToken), context))?.status, 404);
 assert.equal((await (await inbox.GET(request("pod", token)))!.json()).data.length, 0);
 for (let index = 0; index < 3; index++) {
   const nextDriver = await prisma.deliveryStaff.create({ data: { fullName: "Driver " + index, phone: "0100" } });
   const shipment = await cash.POST(request("stock-out/cash-customer", admin, {
     ...issueBody, invoiceNumber: invoiceNumber.toUpperCase(), deliveryStaffId: nextDriver.id, invoiceOfficerId: undefined,
   }));
   assert.equal(shipment?.status, 201);
 }
 let view = await invoiceView(delivery.id);
 assert.equal(view?.deliveries.length, 4);
 assert.equal(view?.totalQuantity, 200);
 const anotherCustomer = await cash.POST(request("stock-out/cash-customer", admin, { ...issueBody, quantity: 1, cashCustomerName: "Another Customer" }));
 assert.equal(anotherCustomer?.status, 201);
 const separateOrder = (await anotherCustomer!.json()).data;
 const separateDelivery = await prisma.delivery.findUniqueOrThrow({ where: { stockOutId: separateOrder.id } });
 assert.notEqual(separateDelivery.invoiceGroupId, delivery.invoiceGroupId);
 const ready = (ready: boolean, updatedAt: string) => readiness.POST(request("pod", admin, { ready, updatedAt, reason: "Customer order complete" }), context);
 assert.equal((await ready(true, view!.updatedAt.toISOString()))?.status, 409);
 await prisma.delivery.updateMany({ where: { invoiceGroupId: delivery.invoiceGroupId }, data: { status: "DELIVERED" } });
 assert.equal((await ready(true, view!.updatedAt.toISOString()))?.status, 200);
 assert.equal((await (await inbox.GET(request("pod", token)))!.json()).data.length, 1);
 view = await invoiceView(delivery.id);
 assert.equal(view?.deliveredQuantity, 200);
 assert.equal((await status.PATCH(request("pod", admin, { status: "NOT_DELIVERED", note: "Test locked invoice" }, "PATCH"), context))?.status, 409);
 assert.equal((await cash.POST(request("stock-out/cash-customer", admin, issueBody)))?.status, 409);
 assert.equal((await cash.POST(request("stock-out/cash-customer", admin, { ...issueBody, invoiceOfficerId: undefined, deliveryStaffId: undefined })))?.status, 409);
 assert.equal((await ready(false, view!.updatedAt.toISOString()))?.status, 200);
 view = await invoiceView(delivery.id);
 assert.equal((await ready(true, view!.updatedAt.toISOString()))?.status, 200);
 view = await invoiceView(delivery.id);
 const box = { x: 0.1, y: 0.7, width: 0.4, height: 0.15 };
 assert.equal((await template.PUT(request("pod/template", token, box, "PUT")))?.status, 403);
 assert.equal((await template.PUT(request("pod/template", admin, box, "PUT")))?.status, 200);
 const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j5ZkAAAAASUVORK5CYII=";
 const body = { receivedBy: "Ahmed", document: png, signature: png, updatedAt: view!.updatedAt.toISOString() };
 const preview = await pod.POST(request("pod", token, { ...body, preview: true }), context);
 assert.equal(preview?.status, 200);
 assert.equal((await PDFDocument.load(await preview!.arrayBuffer())).getPageCount(), 1);
 assert.equal(await prisma.proofOfDelivery.count({ where: { deliveryId: delivery.id } }), 0);
 const saved = await pod.POST(request("pod", token, body), context);
 assert.equal(saved?.status, 200);
 assert.equal((await pod.POST(request("pod", token, body), context))?.status, 409);
 const file = await pod.GET(request("pod?file=signed.pdf", token), context);
 assert.equal(file?.headers.get("Content-Type"), "application/pdf");
 assert.equal((await pod.GET(request("pod?file=signed.pdf", otherToken), context))?.status, 404);
 assert.equal((await prisma.inventory.findUniqueOrThrow({ where: { id: inventory.id } })).currentQuantity, 99);
 assert.equal((await prisma.delivery.findUniqueOrThrow({ where: { id: delivery.id } })).status, "DELIVERED");
 assert.equal((await cash.POST(request("stock-out/cash-customer", admin, issueBody)))?.status, 409);
 const submitted = await invoiceView(delivery.id);
 assert.equal((await ready(false, submitted!.updatedAt.toISOString()))?.status, 409);
 assert.equal(await prisma.proofOfDelivery.count({ where: { delivery: { invoiceGroupId: delivery.invoiceGroupId } } }), 1);
});
