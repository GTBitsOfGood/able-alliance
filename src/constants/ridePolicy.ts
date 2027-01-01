// Pickup times and windows must fall inside these hours (America/New_York).
export const SERVICE_START_TIME = "07:30";
export const SERVICE_END_TIME = "19:45";
export const TRIP_WINDOW_DEFAULT_MINUTES = 20;
export const RIDE_TIME_INCREMENT_MINUTES = 5;

// Student edits require strictly more than this many hours before pickup.
export const STUDENT_EDIT_MIN_NOTICE_HOURS = 3;

// Maximum cumulative delay and step size for student and driver delay reports.
export const STUDENT_MAX_DELAY_MINUTES = 5;
export const STUDENT_DELAY_MINUTE_INCREMENT = 1;

export const DRIVER_MAX_DELAY_MINUTES = 10;
export const DRIVER_DELAY_MINUTE_INCREMENT = 2;
