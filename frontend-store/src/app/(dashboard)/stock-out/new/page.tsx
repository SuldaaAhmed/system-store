import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomerStockOutForm } from "@/features/stock-out/components/customer-stock-out-form";
import { CashCustomerForm } from "@/features/stock-out/components/cash-customer-form";
import { SampleForm } from "@/features/stock-out/components/sample-form";
import { TransferOutForm } from "@/features/stock-out/components/transfer-out-form";

export const metadata: Metadata = { title: "New Stock Out" };

export default function NewStockOutPage() {
  return (
    <ModulePageContainer
      title="New Stock Out"
      description="Choose the type of outgoing stock and fill in the details."
    >
      <Tabs defaultValue="customer">
        <TabsList>
          <TabsTrigger value="customer">Customer</TabsTrigger>
          <TabsTrigger value="cash_customer">Cash customer</TabsTrigger>
          <TabsTrigger value="sample">Sample</TabsTrigger>
          <TabsTrigger value="transfer_out">Transfer out</TabsTrigger>
        </TabsList>
        <TabsContent value="customer">
          <Card>
            <CardContent className="pt-6">
              <CustomerStockOutForm />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="cash_customer">
          <Card>
            <CardContent className="pt-6">
              <CashCustomerForm />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="sample">
          <Card>
            <CardContent className="pt-6">
              <SampleForm />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="transfer_out">
          <Card>
            <CardContent className="pt-6">
              <TransferOutForm />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModulePageContainer>
  );
}

