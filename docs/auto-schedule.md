# Auto Scheduling

Auto-scheduling solves a binary integer linear program (ILP) for one weekday's ride requests.

## Variables

The binary variable $x_{rdv}=1$ assigns ride $r$ to driver $d$ and vehicle $v$.

A variable exists only if pickup is between 7:30 a.m. and 7:45 p.m. inclusive, a dated shift pairs $d$ with $v$ for the full ride, both are active, the vehicle meets the ride's wheelchair requirement, and both resources are compatible with their existing bookings.

## Objective

```math
\max \quad \sum_{r,d,v}x_{rdv}
```

Maximize the number of fulfilled rides.

## Subject To

Ineligible triples contribute zero to the sums. The constraints apply to each ride and each incompatible pair of rides for every driver and vehicle.

| Constraint                     | Rule                                       |
| ------------------------------ | ------------------------------------------ |
| $\sum_{d,v}x_{rdv}\le 1$       | Each ride gets at most one assignment.     |
| $\sum_v(x_{rdv}+x_{sdv})\le 1$ | Incompatible rides cannot share a driver.  |
| $\sum_d(x_{rdv}+x_{sdv})\le 1$ | Incompatible rides cannot share a vehicle. |

## Compatible Rides

Two rides can share a driver or vehicle if either order leaves room for 5 minutes of turnaround plus estimated travel from drop-off to the next pickup.

A ride ends at its delayed drop-off estimate, or at pickup plus estimated travel if no drop-off estimate exists. The end is floored at pickup before adding boarding time:

- 10 minutes for ramp accommodations.
- 5 minutes for other accommodations.
- 0 minutes otherwise.

The scheduler uses this compatibility rule to check existing bookings and prevent conflicting assignments among requested rides.

## Solving

[HiGHS](https://highs.dev/) has a 20-second solver time limit. Generation returns proposed assignments, unassigned rides with reasons, and the solver status.
