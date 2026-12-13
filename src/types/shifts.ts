export type ShiftInput = {
  driverId: string;
  vehicleId: string;
  startsAt: string;
  endsAt: string;
};

export type CalendarShift = ShiftInput & {
  id: string;
  driver: { id: string; firstName: string; lastName: string };
  vehicle: { id: string; name: string; vehicleId: string };
  _count: { routes: number };
};

export type ShiftPlanner = {
  shifts: CalendarShift[];
  previous: CalendarShift[];
  drivers: CalendarShift["driver"][];
  vehicles: CalendarShift["vehicle"][];
  missingDays: string[];
  emptyDays: string[];
  through: string;
};
