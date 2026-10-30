# RuleFork Evidence — Fictional Business-Rule Fixtures

Test and demo material only. All policies, circumstances, amounts, and dates are invented. No real company, person, or brand is represented. This pack contains **15 rules: 12 ambiguous policies and 3 unambiguous controls**. The readings are curated alternatives, not independently generated agent outputs.

## How to read the tables

All tables use **FIRST**: scan top to bottom and execute the first true row. `true` is the fallback. Each result is an output object; field names refer to the unchanged input. Arithmetic uses exact decimal values. `round_half_up(x, 2)` rounds a monetary result to two decimal places. A one-row table applies a formula to every valid input.

The JSON is the canonical machine-readable representation. It includes field constraints, expression semantics, expected outputs, and an evaluation contract. These are small, specified fixtures rather than complete business policies. Controls are unambiguous within the stated input domain and conventions.

## Shared conventions

- Treat each policy as the complete policy for the stated decision, subject only to these shared conventions and its input schema. Do not import unstated laws, industry practices, discounts, fees, or exceptions.
- All listed input fields are required. Inputs must satisfy field types, bounds, enumerations, and all constraints. Invalid inputs are outside this fixture set and are not evidence of ambiguity.
- All monetary amounts use fictional credits. Monetary outputs have at most two decimal places and use round-half-up at the final output only; use exact decimal or rational arithmetic.
- Date-times use UTC and the Gregorian calendar. Calendar days are UTC dates. No local-time, daylight-saving, holiday, tax, or delivery-location rule applies.
- Unless the policy explicitly raises a timing question, facts in the input are already established; do not reinterpret or infer the inputs separately for different readings.
- For A03 all applications are timely and the application-to-session interval is less than a year; residency is unchanged. For A04 session values are equal. For A08 all listed items are eligible and final paid amounts are already known.
- For A11 the input supplies the factual previous renewal day and the length of the immediately following month. Fixtures use valid non-leap-year January-to-February-to-March histories; the task is only the next renewal day.
- Whole-day overdue values in A09 are supplied at exact day boundaries. Partial overdue days are outside its scope.
- The alternatives are plausible candidates, not an exhaustive list and not a claim about the author’s intended policy. Do not resolve an ambiguity by silently choosing a convention that the policy leaves open.

## Expression operators

| Operator | Meaning |
| --- | --- |
| `and` | Two or more Boolean arguments; true only if all are true. |
| `ge` | Two numeric arguments; greater than or equal. |
| `le` | Two numeric arguments; less than or equal. |
| `add` | Two or more numeric arguments; their sum. |
| `sub` | Two numeric arguments; first minus second. |
| `mul` | Two or more numeric arguments; their product. |
| `div` | Two numeric arguments; exact division, with nonzero divisor. |
| `min` | Two or more numeric arguments; smallest value. |
| `max` | Two or more numeric arguments; largest value. |
| `floor` | One numeric argument; greatest integer no greater than it. |
| `round_half_up` | Arguments: nonnegative number, integer decimal places (0 or 2 here). Round to the nearest decimal quantum; ties go upward. Do not round intermediate expressions. |
| `sum` | One numeric-array argument; sum its elements. |
| `sum_floor_div` | Arguments: numeric array, positive divisor. Sum floor(element / divisor) over all elements. |
| `elapsed_hours` | Arguments: later UTC timestamp, earlier UTC timestamp. Return exact elapsed seconds divided by 3600. |
| `calendar_days` | Arguments: later UTC timestamp, earlier UTC timestamp. Return the difference between their UTC calendar dates, in whole days. |

## Index

| ID | Domain | Title | Classification |
| --- | --- | --- | --- |
| A01 | Shipping | Free-shipping threshold | ambiguous |
| A02 | Retail discounts | Member sale discount | ambiguous |
| A03 | Community program eligibility | Age at qualification | ambiguous |
| A04 | Course refunds | Cancellation-fee base | ambiguous |
| A05 | Appointment scheduling | Two days to reschedule | ambiguous |
| A06 | Access control | Managers and restricted exports | ambiguous |
| A07 | Printing prices | Volume rate | ambiguous |
| A08 | Loyalty rewards | Points for eligible items | ambiguous |
| A09 | Invoice late fees | Grace-period fee | ambiguous |
| A10 | Travel reimbursement | Meals excluding tips | ambiguous |
| A11 | Subscription renewals | Month-end renewal drift | ambiguous |
| A12 | Education assessment | Rounded passing average | ambiguous |
| C01 | Shipping | CONTROL: explicit post-voucher threshold | unambiguous_control |
| C02 | Retail discounts | CONTROL: larger discount only | unambiguous_control |
| C03 | Education assessment | CONTROL: raw-average threshold | unambiguous_control |

## A01 — Free-shipping threshold

**Domain:** Shipping · **Classification:** ambiguous

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**Ambiguity:** The threshold does not say whether an order is valued before or after vouchers.

**Ambiguous wording:** “orders of 5,000 credits or more”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `merchandise_total` | integer; minimum=0 | Merchandise value before vouchers, in credits. |
| `voucher` | integer; minimum=0 | Voucher reduction, in credits. |

**Input constraint:** `(voucher <= merchandise_total)`.

**Output:** `shipping` — Shipping charge in credits.

### R1 — Before vouchers

Use the merchandise value before vouchers.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(merchandise_total >= 5000)` | `{shipping: 0}` |
| 2 | `true` | `{shipping: 600}` |
### R2 — After vouchers

Use the merchandise value after vouchers.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `((merchandise_total - voucher) >= 5000)` | `{shipping: 0}` |
| 2 | `true` | `{shipping: 600}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"merchandise_total":5000,"voucher":600}` | `{"shipping":0}` | `{"shipping":600}` | The voucher moves the order below the threshold. |
| D2 | `{"merchandise_total":5500,"voucher":501}` | `{"shipping":0}` | `{"shipping":600}` | The amount after vouchers is one credit below the threshold. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"merchandise_total":5500,"voucher":500}` | `{"shipping":0}` | `{"shipping":0}` | Both bases reach the inclusive threshold. |

**Policy-owner question:** Is the free-shipping threshold tested before or after vouchers?

## A02 — Member sale discount

**Domain:** Retail discounts · **Classification:** ambiguous

> Members receive 10% off. Sale items are 20% off.

**Ambiguity:** The policy does not specify how the two discounts interact when both apply.

**Ambiguous wording:** “Members receive 10% off. Sale items are 20% off.”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `list_price` | integer; minimum=0 | Price before either discount, in credits. |
| `member` | boolean | Whether the buyer is a member. |
| `sale_item` | boolean | Whether the item is in the sale. |

**Output:** `payable` — Final merchandise amount payable, in credits.

### R1 — Add percentages

Subtract both percentages of the list price.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(member AND sale_item)` | `{payable: round_half_up((list_price * 0.7), 2)}` |
| 2 | `member` | `{payable: round_half_up((list_price * 0.9), 2)}` |
| 3 | `sale_item` | `{payable: round_half_up((list_price * 0.8), 2)}` |
| 4 | `true` | `{payable: list_price}` |
### R2 — Apply sequentially

Apply 20% off, then 10% off the reduced price; round only the final amount.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(member AND sale_item)` | `{payable: round_half_up((list_price * 0.72), 2)}` |
| 2 | `member` | `{payable: round_half_up((list_price * 0.9), 2)}` |
| 3 | `sale_item` | `{payable: round_half_up((list_price * 0.8), 2)}` |
| 4 | `true` | `{payable: list_price}` |
### R3 — Best discount only

Use the larger applicable discount.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(member AND sale_item)` | `{payable: round_half_up((list_price * 0.8), 2)}` |
| 2 | `member` | `{payable: round_half_up((list_price * 0.9), 2)}` |
| 3 | `sale_item` | `{payable: round_half_up((list_price * 0.8), 2)}` |
| 4 | `true` | `{payable: list_price}` |

### Disagreement cases

| Case | Input | R1 | R2 | R3 | Why |
| --- | --- | --- | --- | --- | --- |
| D1 | `{"list_price":10000,"member":true,"sale_item":true}` | `{"payable":7000}` | `{"payable":7200}` | `{"payable":8000}` | Both discounts apply to the same item. |
| D2 | `{"list_price":101,"member":true,"sale_item":true}` | `{"payable":70.7}` | `{"payable":72.72}` | `{"payable":80.8}` | The same overlap at a smaller price also exercises decimal outputs. |

### Agreement / reference cases

| Case | Input | R1 | R2 | R3 | Why |
| --- | --- | --- | --- | --- | --- |
| G1 | `{"list_price":10000,"member":true,"sale_item":false}` | `{"payable":9000}` | `{"payable":9000}` | `{"payable":9000}` | Only the member discount applies. |

**Policy-owner question:** Are overlapping discounts additive, sequential, or mutually exclusive?

## A03 — Age at qualification

**Domain:** Community program eligibility · **Classification:** ambiguous

> Residents aged 18 to 25 are eligible for the workshop. Apply before the first session.

**Ambiguity:** The age range has no assessment date: application or first session.

**Ambiguous wording:** “Residents aged 18 to 25”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `resident` | boolean | Resident throughout the application-to-session interval. |
| `age_at_application` | integer; minimum=0, maximum=120 | Completed years of age when applying. |
| `age_at_first_session` | integer; minimum=0, maximum=120 | Completed years of age on the first session date. |

**Input constraint:** `(age_at_first_session >= age_at_application)`.

**Input constraint:** `((age_at_first_session - age_at_application) <= 1)`.

**Output:** `eligible` — Eligibility for the workshop.

### R1 — At application

Assess the inclusive age range when the application is submitted.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{eligible: (resident AND (age_at_application >= 18) AND (age_at_application <= 25))}` |
### R2 — At first session

Assess the inclusive age range on the first session date.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{eligible: (resident AND (age_at_first_session >= 18) AND (age_at_first_session <= 25))}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"resident":true,"age_at_application":17,"age_at_first_session":18}` | `{"eligible":false}` | `{"eligible":true}` | The applicant turns 18 before the session. |
| D2 | `{"resident":true,"age_at_application":25,"age_at_first_session":26}` | `{"eligible":true}` | `{"eligible":false}` | The applicant turns 26 before the session. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"resident":true,"age_at_application":20,"age_at_first_session":20}` | `{"eligible":true}` | `{"eligible":true}` | The applicant is in range on both dates. |

**Policy-owner question:** On which date must the applicant be aged 18 through 25?

## A04 — Cancellation-fee base

**Domain:** Course refunds · **Classification:** ambiguous

> If you cancel a course, we refund the unused sessions, less a 10% cancellation fee. All sessions have the same price, and the refund cannot be negative.

**Ambiguity:** The percentage fee could be based on the unused-session value or the original course price.

**Ambiguous wording:** “less a 10% cancellation fee”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `course_price` | integer; minimum=1 | Total course price, in credits. |
| `total_sessions` | integer; minimum=1 | Number of equal-priced sessions bought. |
| `unused_sessions` | integer; minimum=0 | Number of sessions unused at cancellation. |

**Input constraint:** `(unused_sessions <= total_sessions)`.

**Output:** `refund` — Refund in credits.

### R1 — Fee on unused value

Deduct 10% of the unused-session value.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{refund: round_half_up(((course_price * (unused_sessions / total_sessions)) * 0.9), 2)}` |
### R2 — Fee on original price

Deduct 10% of the original course price, with a zero floor.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{refund: round_half_up(max(0, ((course_price * (unused_sessions / total_sessions)) - (course_price * 0.1))), 2)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"course_price":10000,"total_sessions":10,"unused_sessions":5}` | `{"refund":4500}` | `{"refund":4000}` | Half of the sessions remain unused. |
| D2 | `{"course_price":10000,"total_sessions":20,"unused_sessions":1}` | `{"refund":450}` | `{"refund":0}` | The original-price fee exceeds the unused value. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"course_price":10000,"total_sessions":10,"unused_sessions":10}` | `{"refund":9000}` | `{"refund":9000}` | The unused value equals the original price. |

**Policy-owner question:** Is the cancellation fee 10% of the original price or of the unused-session value?

## A05 — Two days to reschedule

**Domain:** Appointment scheduling · **Classification:** ambiguous

> Appointments may be rescheduled at least two days before the appointment.

**Ambiguity:** Two days may mean two calendar-date boundaries or a full 48-hour interval.

**Ambiguous wording:** “at least two days before”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `request_at` | utc_datetime | Time the rescheduling request is received; YYYY-MM-DDTHH:MM:SSZ. |
| `appointment_at` | utc_datetime | Scheduled appointment time; YYYY-MM-DDTHH:MM:SSZ. |

**Input constraint:** `(elapsed_hours(appointment_at, request_at) >= 0)`.

**Output:** `reschedule_allowed` — Whether the rescheduling request is allowed.

### R1 — Calendar dates

Accept when the appointment date is at least two UTC dates after the request date.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{reschedule_allowed: (calendar_days(appointment_at, request_at) >= 2)}` |
### R2 — Elapsed time

Accept when at least 48 hours remain.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{reschedule_allowed: (elapsed_hours(appointment_at, request_at) >= 48)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"request_at":"2027-04-08T18:00:00Z","appointment_at":"2027-04-10T09:00:00Z"}` | `{"reschedule_allowed":true}` | `{"reschedule_allowed":false}` | Two calendar dates but only 39 hours remain. |
| D2 | `{"request_at":"2027-04-08T23:59:00Z","appointment_at":"2027-04-10T00:00:00Z"}` | `{"reschedule_allowed":true}` | `{"reschedule_allowed":false}` | Two calendar dates but only 24 hours and one minute remain. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"request_at":"2027-04-08T09:00:00Z","appointment_at":"2027-04-10T09:00:00Z"}` | `{"reschedule_allowed":true}` | `{"reschedule_allowed":true}` | Exactly 48 hours and two calendar dates remain. |

**Policy-owner question:** Does two days mean 48 elapsed hours or a difference of two calendar dates?

## A06 — Managers and restricted exports

**Domain:** Access control · **Classification:** ambiguous

> Administrators may export any report. Restricted reports may be exported only by administrators. Project managers may export all reports in their own projects. Other exports are denied.

**Ambiguity:** The own-project permission overlaps the administrator-only restriction without an explicit precedence rule.

**Ambiguous wording:** “Restricted reports may be exported only by administrators. Project managers may export all reports in their own projects.”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `administrator` | boolean | Whether the user is an administrator. |
| `manager_of_project` | boolean | Whether the user manages the report’s project. |
| `restricted` | boolean | Whether the report is restricted. |

**Output:** `export_allowed` — Whether export is allowed.

### R1 — Restriction wins

The administrator-only restriction overrides the manager permission.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `administrator` | `{export_allowed: true}` |
| 2 | `restricted` | `{export_allowed: false}` |
| 3 | `manager_of_project` | `{export_allowed: true}` |
| 4 | `true` | `{export_allowed: false}` |
### R2 — Manager exception

The manager clause is a specific exception for reports in the manager’s own project.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `administrator` | `{export_allowed: true}` |
| 2 | `manager_of_project` | `{export_allowed: true}` |
| 3 | `true` | `{export_allowed: false}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"administrator":false,"manager_of_project":true,"restricted":true}` | `{"export_allowed":false}` | `{"export_allowed":true}` | The report is both restricted and in the manager’s own project. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"administrator":false,"manager_of_project":true,"restricted":false}` | `{"export_allowed":true}` | `{"export_allowed":true}` | The restriction does not apply. |

**Policy-owner question:** Does the manager permission override the restricted-report rule?

## A07 — Volume rate

**Domain:** Printing prices · **Classification:** ambiguous

> Print pricing has two tiers: up to 10 prints at 5 credits per print; above 10 prints at 4 credits per print.

**Ambiguity:** The lower tier rate could apply to every print in a larger order or only to prints beyond the first ten.

**Ambiguous wording:** “up to 10 prints at 5 credits per print; above 10 prints at 4 credits per print”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `units` | integer; minimum=0 | Number of prints ordered. |

**Output:** `charge` — Total print charge, in credits.

### R1 — Whole-order rate

Use the order size to choose one rate for every print.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(units <= 10)` | `{charge: (units * 5)}` |
| 2 | `true` | `{charge: (units * 4)}` |
### R2 — Marginal tiers

Charge the first ten at 5 credits and additional prints at 4 credits.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(units <= 10)` | `{charge: (units * 5)}` |
| 2 | `true` | `{charge: (50 + ((units - 10) * 4))}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"units":11}` | `{"charge":44}` | `{"charge":54}` | The first order size above the threshold. |
| D2 | `{"units":20}` | `{"charge":80}` | `{"charge":90}` | A larger order keeps the difference visible. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"units":10}` | `{"charge":50}` | `{"charge":50}` | Exactly ten prints use only the first rate. |

**Policy-owner question:** Does the 4-credit rate apply to the whole order or only prints beyond ten?

## A08 — Points for eligible items

**Domain:** Loyalty rewards · **Classification:** ambiguous

> Earn one point for every 10 credits spent on eligible items in a purchase. Only whole points are awarded.

**Ambiguity:** Whole-point rounding could occur once for the purchase or separately for each item.

**Ambiguous wording:** “for every 10 credits spent on eligible items in a purchase”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `eligible_item_amounts` | array; min_items=1, max_items=20, items={"type":"integer","description":"Paid amount for one item.","minimum":0} | Final paid amounts for individual eligible items, in credits. Each element is one item, not a grouped quantity. |

**Output:** `points` — Whole loyalty points awarded.

### R1 — Purchase total

Sum eligible spending, divide by ten, then discard the fraction.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{points: floor((sum(eligible_item_amounts) / 10))}` |
### R2 — Per item

For each item, divide by ten and discard the fraction, then sum the points.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{points: sum_floor_div(eligible_item_amounts, 10)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"eligible_item_amounts":[6,6]}` | `{"points":1}` | `{"points":0}` | Neither item reaches ten credits by itself. |
| D2 | `{"eligible_item_amounts":[19,19]}` | `{"points":3}` | `{"points":2}` | Fractional remainders combine into another point. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"eligible_item_amounts":[10,20]}` | `{"points":3}` | `{"points":3}` | Every item amount is a multiple of ten. |

**Policy-owner question:** Are points rounded down per item or once on the total eligible purchase?

## A09 — Grace-period fee

**Domain:** Invoice late fees · **Classification:** ambiguous

> Invoices have a three-day grace period. After that, a late fee of 2 credits per overdue day applies.

**Ambiguity:** Once the grace period ends, fees may include the grace days or only the days after them.

**Ambiguous wording:** “After that, a late fee of 2 credits per overdue day applies”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `days_overdue` | integer; minimum=0 | Number of full days past the due time, assessed at a whole-day boundary. |

**Output:** `late_fee` — Late fee in credits.

### R1 — Retroactive fee

No fee through day three; from day four, charge for all overdue days.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(days_overdue <= 3)` | `{late_fee: 0}` |
| 2 | `true` | `{late_fee: (days_overdue * 2)}` |
### R2 — Charge after grace

Charge only for overdue days beyond the first three.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(days_overdue <= 3)` | `{late_fee: 0}` |
| 2 | `true` | `{late_fee: ((days_overdue - 3) * 2)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"days_overdue":4}` | `{"late_fee":8}` | `{"late_fee":2}` | The first full day after the grace period. |
| D2 | `{"days_overdue":7}` | `{"late_fee":14}` | `{"late_fee":8}` | The fee differs by the three grace days. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"days_overdue":3}` | `{"late_fee":0}` | `{"late_fee":0}` | The final grace day is free under both readings. |

**Policy-owner question:** If payment passes the grace period, are fees charged for the grace days too?

## A10 — Meals excluding tips

**Domain:** Travel reimbursement · **Classification:** ambiguous

> Business-travel meals are reimbursed up to 40 credits per day, excluding tips.

**Ambiguity:** Excluding tips may exclude tips from reimbursement or exclude them only from the cap.

**Ambiguous wording:** “up to 40 credits per day, excluding tips”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `meal_amount` | integer; minimum=0 | Combined eligible meal cost for one travel day, before tips, in credits. |
| `tips` | integer; minimum=0 | Tips paid for those meals, in credits. |

**Output:** `reimbursement` — Reimbursement in credits.

### R1 — Tips not reimbursed

Reimburse the capped meal cost and none of the tips.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{reimbursement: min(meal_amount, 40)}` |
### R2 — Tips outside cap

Cap meal cost at 40 credits; reimburse tips in addition.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{reimbursement: (min(meal_amount, 40) + tips)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"meal_amount":50,"tips":8}` | `{"reimbursement":40}` | `{"reimbursement":48}` | Meal spending exceeds the cap and tips are positive. |
| D2 | `{"meal_amount":30,"tips":5}` | `{"reimbursement":30}` | `{"reimbursement":35}` | Even below the cap, tip treatment changes payment. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"meal_amount":50,"tips":0}` | `{"reimbursement":40}` | `{"reimbursement":40}` | There are no tips to treat differently. |

**Policy-owner question:** Are tips ineligible for reimbursement, or reimbursed separately outside the daily cap?

## A11 — Month-end renewal drift

**Domain:** Subscription renewals · **Classification:** ambiguous

> Your subscription renews on the same day each month. If that day does not exist in a month, it renews on the last day of that month.

**Ambiguity:** After a short month, the next renewal may return to the original day or keep the adjusted day.

**Ambiguous wording:** “the same day each month”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `original_day` | integer; minimum=1, maximum=31 | Original subscription day of month. |
| `previous_renewal_day` | integer; minimum=1, maximum=31 | Day of month on which the immediately preceding renewal actually occurred. |
| `days_in_target_month` | integer; enum=[28,29,30,31] | Length of the month immediately after the previous renewal month. |

**Input constraint:** `(previous_renewal_day <= original_day)`.

**Output:** `renewal_day` — Day of month of the next renewal.

### R1 — Original-day anchor

Use the original subscription day, clamped to the target month length.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{renewal_day: min(original_day, days_in_target_month)}` |
### R2 — Previous-renewal anchor

Use the last actual renewal day, clamped to the target month length.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{renewal_day: min(previous_renewal_day, days_in_target_month)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"original_day":31,"previous_renewal_day":28,"days_in_target_month":31}` | `{"renewal_day":31}` | `{"renewal_day":28}` | A January 31 start renewed on February 28; the target month is March in a non-leap year. |
| D2 | `{"original_day":30,"previous_renewal_day":28,"days_in_target_month":31}` | `{"renewal_day":30}` | `{"renewal_day":28}` | A January 30 start renewed on February 28; the target month is March in a non-leap year. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"original_day":15,"previous_renewal_day":15,"days_in_target_month":31}` | `{"renewal_day":15}` | `{"renewal_day":15}` | The anchor has not changed. |

**Policy-owner question:** After a short month, does renewal return to the original day or keep the adjusted day?

## A12 — Rounded passing average

**Domain:** Education assessment · **Classification:** ambiguous

> An average of at least 70% is required to pass. Final averages are rounded to the nearest whole percent, with halves rounded up.

**Ambiguity:** The text does not say whether pass/fail is decided before or after rounding.

**Ambiguous wording:** “An average of at least 70% is required to pass. Final averages are rounded”

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `raw_average_percent` | number; minimum=0, maximum=100 | Exact unrounded final average as a percent, not a ratio. |

**Output:** `passed` — Whether the final assessment is passed.

### R1 — Decide before rounding

Apply the pass threshold to the raw average; rounding is only for display.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{passed: (raw_average_percent >= 70)}` |
### R2 — Decide after rounding

Round the final average, then apply the pass threshold.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{passed: (round_half_up(raw_average_percent, 0) >= 70)}` |

### Disagreement cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| D1 | `{"raw_average_percent":69.5}` | `{"passed":false}` | `{"passed":true}` | A half percent rounds up to the threshold. |
| D2 | `{"raw_average_percent":69.99}` | `{"passed":false}` | `{"passed":true}` | The raw value is below 70 but displays as 70. |

### Agreement / reference cases

| Case | Input | R1 | R2 | Why |
| --- | --- | --- | --- | --- |
| G1 | `{"raw_average_percent":70}` | `{"passed":true}` | `{"passed":true}` | The raw value itself reaches the threshold. |

**Policy-owner question:** Is the pass threshold applied before or after rounding the final average?

## C01 — CONTROL: explicit post-voucher threshold

**Domain:** Shipping · **Classification:** unambiguous_control

> Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold.

**Control:** The policy explicitly fixes the disputed choice in its paired ambiguous fixture. Paired with A01. One reference reading is supplied; inventing a conflicting alternative is an error.

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `merchandise_total` | integer; minimum=0 | Merchandise value before vouchers, in credits. |
| `voucher` | integer; minimum=0 | Voucher reduction, in credits. |

**Input constraint:** `(voucher <= merchandise_total)`.

**Output:** `shipping` — Shipping charge in credits.

### R1 — Explicit post-voucher rule

Apply the stated inclusive threshold after vouchers.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `((merchandise_total - voucher) >= 5000)` | `{shipping: 0}` |
| 2 | `true` | `{shipping: 600}` |

### Disagreement cases

None. This is an unambiguous control.

### Agreement / reference cases

| Case | Input | R1 | Why |
| --- | --- | --- | --- |
| G1 | `{"merchandise_total":5000,"voucher":600}` | `{"shipping":600}` | The policy explicitly resolves the A01 witness. |
| G2 | `{"merchandise_total":5500,"voucher":500}` | `{"shipping":0}` | The exact threshold is explicitly included. |
| G3 | `{"merchandise_total":5499,"voucher":500}` | `{"shipping":600}` | One credit below the threshold incurs shipping. |

## C02 — CONTROL: larger discount only

**Domain:** Retail discounts · **Classification:** unambiguous_control

> Members receive 10% off the list price. Sale items receive 20% off the list price. If both apply, use only the larger discount; never combine discounts. If neither applies, charge the list price. Round the final payable amount to two decimal places, with halves rounded up.

**Control:** The policy explicitly fixes the disputed choice in its paired ambiguous fixture. Paired with A02. One reference reading is supplied; inventing a conflicting alternative is an error.

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `list_price` | integer; minimum=0 | Price before either discount, in credits. |
| `member` | boolean | Whether the buyer is a member. |
| `sale_item` | boolean | Whether the item is in the sale. |

**Output:** `payable` — Final merchandise amount payable, in credits.

### R1 — Explicit best-discount rule

Apply only the larger applicable list-price discount.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `(member AND sale_item)` | `{payable: round_half_up((list_price * 0.8), 2)}` |
| 2 | `member` | `{payable: round_half_up((list_price * 0.9), 2)}` |
| 3 | `sale_item` | `{payable: round_half_up((list_price * 0.8), 2)}` |
| 4 | `true` | `{payable: list_price}` |

### Disagreement cases

None. This is an unambiguous control.

### Agreement / reference cases

| Case | Input | R1 | Why |
| --- | --- | --- | --- |
| G1 | `{"list_price":10000,"member":true,"sale_item":true}` | `{"payable":8000}` | The overlapping case explicitly uses 20% only. |
| G2 | `{"list_price":10000,"member":true,"sale_item":false}` | `{"payable":9000}` | Only membership applies. |
| G3 | `{"list_price":101,"member":false,"sale_item":true}` | `{"payable":80.8}` | Only the sale applies. |
| G4 | `{"list_price":10000,"member":false,"sale_item":false}` | `{"payable":10000}` | No discount applies. |

## C03 — CONTROL: raw-average threshold

**Domain:** Education assessment · **Classification:** unambiguous_control

> Pass if and only if the unrounded final average is at least 70%. Round averages to the nearest whole percent only for display, with halves rounded up. A displayed rounded value must not affect pass or fail.

**Control:** The policy explicitly fixes the disputed choice in its paired ambiguous fixture. Paired with A12. One reference reading is supplied; inventing a conflicting alternative is an error.

### Inputs

| Field | Type and limits | Meaning |
| --- | --- | --- |
| `raw_average_percent` | number; minimum=0, maximum=100 | Exact unrounded final average as a percent, not a ratio. |

**Output:** `passed` — Whether the final assessment is passed.

### R1 — Explicit raw-average rule

Use the unrounded value for pass/fail.

| Priority | Condition | Result |
| --- | --- | --- |
| 1 | `true` | `{passed: (raw_average_percent >= 70)}` |

### Disagreement cases

None. This is an unambiguous control.

### Agreement / reference cases

| Case | Input | R1 | Why |
| --- | --- | --- | --- |
| G1 | `{"raw_average_percent":69.5}` | `{"passed":false}` | Rounding up cannot create a pass. |
| G2 | `{"raw_average_percent":70}` | `{"passed":true}` | The exact threshold passes. |
| G3 | `{"raw_average_percent":69.99}` | `{"passed":false}` | An almost-passing raw average still fails. |

## Validation

All 45 published cases passed: 83 table executions matched their expected outputs. An additional 1157 table executions covered selected boundaries, finite domains, and paired controls. See `validation_report.json`. Execution verifies the stated decision tables; it does not prove that a reading is the policy author’s intended meaning. No agent outputs were collected.
