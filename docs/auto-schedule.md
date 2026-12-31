# Auto Scheduling

Auto-scheduling solves a binary integer linear program (ILP) for one weekday's ride requests.

## Variables

The binary variable $x_{rs}=1$ assigns ride $r$ to a dated shift $s$. Each shift supplies its driver and vehicle.

A variable exists only if pickup is between 7:30 a.m. and 7:45 p.m. inclusive, the shift covers the full ride, both are active, the vehicle meets the ride's wheelchair requirement, and both resources are compatible with their existing bookings.

## Objective

```math
\max \quad \sum_{r,s}x_{rs}
```

Maximize the number of fulfilled rides.

## Subject To

Ineligible ride/shift pairs contribute zero to the sums. Driver and vehicle constraints span shifts, including the travel and turnaround time between them.

Let $C$ be the set of incompatible ride pairs, $S_d$ the shifts assigned to driver $d$, and $S_v$ the shifts assigned to vehicle $v$.

| Constraint                                                               | Rule                                                        |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- |
| $\sum_s x_{rs}\le 1\quad\forall r$                                       | Each ride gets at most one shift.                           |
| $\sum_{s\in S_d}(x_{rs}+x_{ts})\le 1\quad\forall (r,t)\in C,\ \forall d$ | Incompatible rides cannot use shifts with the same driver.  |
| $\sum_{s\in S_v}(x_{rs}+x_{ts})\le 1\quad\forall (r,t)\in C,\ \forall v$ | Incompatible rides cannot use shifts with the same vehicle. |

## Compatible Rides

Two rides can share a driver or vehicle if either order leaves room for 5 minutes of turnaround plus estimated travel from drop-off to the next pickup.

A ride ends at its delayed drop-off estimate, or at pickup plus estimated travel if no drop-off estimate exists. The end is floored at pickup before adding boarding time:

- 10 minutes for ramp accommodations.
- 5 minutes for other accommodations.
- 0 minutes otherwise.

The scheduler uses this compatibility rule to check existing bookings and prevent conflicting assignments among requested rides.

## Solving

[HiGHS](https://highs.dev/) has a 20-second solver time limit. Generation returns proposed assignments, unassigned rides with reasons, and the solver status.
