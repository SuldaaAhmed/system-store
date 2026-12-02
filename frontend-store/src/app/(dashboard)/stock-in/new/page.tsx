import type { Metadata } from "next";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NewStockForm } from "@/features/stock-in/components/new-stock-form";
import { CustomerReturnForm } from "@/features/stock-in/components/customer-return-form";
import { TransferInForm } from "@/features/stock-in/components/transfer-in-form";

export const metadata: Metadata = { title: "New Stock In" };

export default function NewStockInPage() {
  return (
    <ModulePageContainer
      title="New Stock In"
      description="Choose the type of incoming stock and fill in the details."
    >
      <Tabs defaultValue="new_stock">
        <TabsList>
          <TabsTrigger value="new_stock">New stock</TabsTrigger>
          <TabsTrigger value="customer_return">Customer return</TabsTrigger>
          <TabsTrigger value="transfer_in">Transfer in</TabsTrigger>
        </TabsList>
        <TabsContent value="new_stock">
          <Card>
            <CardContent className="pt-6">
              <NewStockForm />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="customer_return">
          <Card>
            <CardContent className="pt-6">
              <CustomerReturnForm />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="transfer_in">
          <Card>
            <CardContent className="pt-6">
              <TransferInForm />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModulePageContainer>
  );
}

