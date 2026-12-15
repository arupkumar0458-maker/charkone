import type {
  ServiceRequest,
  ServiceStatus,
  ServiceType,
} from "@/types/domain";

export const SERVICE_LABEL: Record<ServiceType, string> = {
  waiter: "Call Waiter",
  water: "Water",
  plate: "Extra Plate",
  cutlery: "Cutlery",
  bill: "Request Bill",
  other: "Other",
};

export const SERVICE_STATUS_TEXT: Record<ServiceStatus, string> = {
  new: "New",
  accepted: "Accepted",
  in_progress: "In Progress",
  completed: "Completed",
};

export const SERVICE_STATUS_TONE: Record<
  ServiceStatus,
  "blue" | "yellow" | "orange" | "green"
> = {
  new: "blue",
  accepted: "yellow",
  in_progress: "orange",
  completed: "green",
};

export const OPEN_SERVICE: ServiceStatus[] = ["new", "accepted", "in_progress"];

export const isOpenRequest = (r: ServiceRequest): boolean =>
  OPEN_SERVICE.includes(r.status);

/** The one legal next status, or null when the request is finished. */
export function nextServiceStatus(r: ServiceRequest): ServiceStatus | null {
  if (r.status === "new") return "accepted";
  if (r.status === "accepted") return "in_progress";
  if (r.status === "in_progress") return "completed";
  return null;
}

export const NEXT_SERVICE_ACTION: Record<
  Exclude<ServiceStatus, "completed">,
  string
> = {
  new: "Accept request",
  accepted: "Mark in progress",
  in_progress: "Mark completed",
};

/** Local-mode id, same format the database uses. */
export const localServiceId = (day: string, n: number): string =>
  `SR${day}${String(n).padStart(4, "0")}`;
