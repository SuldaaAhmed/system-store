import { customerRepository } from "./customer.repository";
import {
  validateCreate,
  validateUpdate,
  validateId,
} from "./customer.validation";
import {
  mapCustomer,
  mapCustomerList,
} from "./customer.mapper";
import type { CustomerListQuery } from "./customer.types";

export const customerService = {
  /**
   * Get all customers with pagination and search.
   */
  async list(query: CustomerListQuery = {}) {
    const result = await customerRepository.list(query);

    return {
      data: mapCustomerList(result.data),
      pagination: result.pagination,
    };
  },

  /**
   * Get one customer by ID.
   */
  async get(id: string) {
    const customerId = validateId(id);

    const customer = await customerRepository.get(customerId);

    return mapCustomer(customer);
  },

  /**
   * Create a new customer.
   */
  async create(input: unknown, actorId?: string) {
    const data = validateCreate(input);

    // Customer data is validated before saving.
    // actorId is accepted for compatibility with API controllers.
    void actorId;

    const customer = await customerRepository.create(data);

    return mapCustomer(customer);
  },

  /**
   * Update customer information.
   */
  async update(id: string, input: unknown) {
    const customerId = validateId(id);
    const data = validateUpdate(input);

    if (Object.keys(data).length === 0) {
      throw new Error("At least one field is required to update a customer.");
    }

    // Confirm that the customer exists before updating.
    await customerRepository.get(customerId);

    const customer = await customerRepository.update(
      customerId,
      data
    );

    return mapCustomer(customer);
  },

  /**
   * Deactivate a customer.
   *
   * This does not delete customer history, stock records,
   * reservations, or delivery records.
   */
  async deactivate(id: string) {
    const customerId = validateId(id);

    const existingCustomer =
      await customerRepository.get(customerId);

    if (existingCustomer.status === "INACTIVE") {
      throw new Error("Customer is already inactive.");
    }

    const customer =
      await customerRepository.deactivate(customerId);

    return mapCustomer(customer);
  },

  /**
   * Alias for deactivate.
   * Keeps compatibility with controllers using remove().
   */
  async remove(id: string) {
    return this.deactivate(id);
  },
};