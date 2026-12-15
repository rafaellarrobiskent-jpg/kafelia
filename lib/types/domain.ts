export type BusinessStatus = "active" | "paused" | "suspended" | "closed";

export type StaffRole = "manager" | "barista" | "staff";

export type MembershipStatus = "pending" | "active" | "rejected" | "removed";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

export type PaymentMethod = "cash_on_pickup";

export type PaymentStatus = "unpaid" | "paid";

export type BusinessPermissions = {
  can_manage_orders: boolean;
  can_confirm_payments: boolean;
  can_manage_products: boolean;
  can_manage_inventory: boolean;
  can_manage_staff: boolean;
  can_view_reports: boolean;
  can_manage_promotions: boolean;
  can_manage_settings: boolean;
};

export const ROLE_DEFAULT_PERMISSIONS: Record<StaffRole, BusinessPermissions> = {
  manager: {
    can_manage_orders: true,
    can_confirm_payments: true,
    can_manage_products: true,
    can_manage_inventory: true,
    can_manage_staff: true,
    can_view_reports: true,
    can_manage_promotions: true,
    can_manage_settings: false,
  },
  barista: {
    can_manage_orders: true,
    can_confirm_payments: true,
    can_manage_products: false,
    can_manage_inventory: true,
    can_manage_staff: false,
    can_view_reports: false,
    can_manage_promotions: false,
    can_manage_settings: false,
  },
  staff: {
    can_manage_orders: true,
    can_confirm_payments: false,
    can_manage_products: false,
    can_manage_inventory: false,
    can_manage_staff: false,
    can_view_reports: false,
    can_manage_promotions: false,
    can_manage_settings: false,
  },
};

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  preparing: "Preparing",
  ready_for_pickup: "Ready for Pickup",
  completed: "Completed",
  cancelled: "Cancelled",
};

export type CategoryGroup = "drinks" | "food";

export const DRINK_CATEGORIES = [
  "Hot Coffee",
  "Iced Coffee",
  "Matcha",
  "Non-Coffee",
  "Frappe",
] as const;

export const FOOD_CATEGORIES = [
  "Pastries & Bakery",
  "Sandwiches",
  "Snacks",
  "Cakes & Desserts",
] as const;

export const GENERAL_CATEGORIES = [
  ...DRINK_CATEGORIES,
  ...FOOD_CATEGORIES,
] as const;

export const SUGAR_LEVEL_OPTIONS = ["0%", "25%", "50%", "75%", "100%"] as const;
export const ICE_LEVEL_OPTIONS = ["No Ice", "Less Ice", "Regular", "Extra Ice"] as const;

export const STARTER_BORDER_SLUG = "ridecoffee-starter-border";
export const STARTER_BORDER_NAME = "RideCoffee Starter Border";
