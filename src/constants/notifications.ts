import { RideReviewAction } from "@/types/api";
import { ToastType, type ToastPayload } from "@/types/notifications";

// Abort toast delivery after this long so a slow websocket service cannot leave requests hanging.
export const TOAST_DELIVERY_TIMEOUT_MS = 2_000;

// In-app notification payloads. Keep user-facing toast copy here.
export const RIDE_NOTIFICATIONS = {
  changesAccepted: (awaitingScheduling = false): ToastPayload => ({
    type: ToastType.Success,
    message: awaitingScheduling
      ? "Changes accepted. Your ride is awaiting scheduling."
      : "Changes accepted.",
  }),

  changesDeclinedKept: (rideTime: string): ToastPayload => ({
    type: ToastType.Info,
    message: `The proposed changes were declined. Your original ride at ${rideTime} remains unchanged.`,
  }),

  driverRideUpdated: (details: string): ToastPayload => ({
    type: ToastType.Warn,
    message: `Your ride has changed. ${details}`,
  }),

  driverRideReleased: (rideTime: string): ToastPayload => ({
    type: ToastType.Warn,
    message: `The edited ride on ${rideTime} is no longer assigned to you.`,
  }),

  ActionRequiredByAdmin: (): ToastPayload => ({
    type: ToastType.Warn,
    message: "Your ride changes are awaiting administrator approval.",
  }),

  ActionRequiredByStudent: (): ToastPayload => ({
    type: ToastType.Warn,
    message:
      "An administrator proposed changes to your ride. Review the details to accept, keep the original time, propose a new time, or cancel.",
  }),

  Requested: (): ToastPayload => ({
    type: ToastType.Info,
    message: "Your ride has been requested.",
  }),

  Scheduled: (): ToastPayload => ({
    type: ToastType.Success,
    message: "Your ride has been scheduled.",
  }),

  EnRoute: (): ToastPayload => ({
    type: ToastType.Info,
    message: "Your driver is on the way!",
  }),

  Arrived: (pickupName: string, scheduledTime: string): ToastPayload => ({
    type: ToastType.Info,
    message: `Your driver has arrived at ${pickupName}. Your ride is scheduled to depart at ${scheduledTime}.`,
  }),

  Pickedup: (): ToastPayload => ({
    type: ToastType.Success,
    message: "You've been picked up. Your ride is in progress.",
  }),

  Completed: (): ToastPayload => ({
    type: ToastType.Success,
    message: "You've been dropped off. Thank you for riding with us!",
  }),

  Missing: (): ToastPayload => ({
    type: ToastType.Warn,
    message:
      "Your driver marked you as a no-show. Please contact an administrator if you still need a ride.",
  }),

  CancelledByStudent: (): ToastPayload => ({
    type: ToastType.Success,
    message: "Your ride has been cancelled.",
  }),

  CancelledByAdmin: (): ToastPayload => ({
    type: ToastType.Success,
    message: "Your ride has been cancelled by an administrator.",
  }),

  seriesCancelled: (count: number, byAdmin: boolean): ToastPayload => ({
    type: ToastType.Success,
    message: `Your recurring rides have been cancelled${byAdmin ? " by an administrator" : ""} (${count === 1 ? "1 ride" : `${count} rides`}).`,
  }),

  driverSeriesCancelled: (count: number): ToastPayload => ({
    type: ToastType.Success,
    message: `${count === 1 ? "1 ride" : `${count} rides`} assigned to you ${count === 1 ? "has" : "have"} been cancelled.`,
  }),

  studentDelayed: (minutes: number): ToastPayload => ({
    type: ToastType.Info,
    message: `Your ride has been delayed by ${minutes} minutes.`,
  }),

  driverDelayed: (minutes: number): ToastPayload => ({
    type: ToastType.Info,
    message: `Your student reported a delay of ${minutes} minutes for their ride.`,
  }),

  studentDriverAssigned: (driverName: string): ToastPayload => ({
    type: ToastType.Success,
    message: `Your driver ${driverName} has been assigned.`,
  }),

  studentDriverChanged: (
    rideTime: string,
    driverName: string,
  ): ToastPayload => ({
    type: ToastType.Success,
    message: `Your driver for ${rideTime} is now ${driverName}.`,
  }),

  studentVehicleChanged: (rideTime: string): ToastPayload => ({
    type: ToastType.Success,
    message: `The vehicle for your ${rideTime} ride has changed.`,
  }),

  driverVehicleChanged: (rideTime: string): ToastPayload => ({
    type: ToastType.Info,
    message: `The vehicle for your ${rideTime} ride has changed.`,
  }),

  driverAssigned: (): ToastPayload => ({
    type: ToastType.Info,
    message: "You have been assigned a new ride.",
  }),

  driverReassigned: (rideTime: string): ToastPayload => ({
    type: ToastType.Warn,
    message: `Your ${rideTime} ride has been reassigned to another driver.`,
  }),

  driverMessage: (text: string): ToastPayload => ({
    type: ToastType.Info,
    message: `Your driver: ${text}`,
  }),
} as const;

export const RIDE_REVIEW_CONFIRMATIONS = {
  [RideReviewAction.Accept]: "Ride changes accepted.",
  [RideReviewAction.DeclineKeep]: "Changes declined. Original ride kept.",
  [RideReviewAction.Decline]: "Changes declined and ride cancelled.",
};
