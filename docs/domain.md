# The business

A shipping company moves liquid cargo around the world in chemical tankers. Cargoes include acids, alkalis, solvents, cooking oils, molasses, milk concentrate and whisky. Each ship has many separate tanks, and every cargo has its own safety and quality rules.

## People

| Role | Does |
|---|---|
| Commercial | Agrees cargo orders with customers: what, how much, from where to where, when, at what rate |
| Planner | Decides which ship carries which orders, and which tank each cargo goes in |
| Operations | Runs voyages: port calls, tank cleaning, manifests |
| Admin | Manages users and the safety rules |

## Words

| Word | Meaning |
|---|---|
| Vessel | A ship. Ids are `V1` to `V12` |
| Tank | One compartment of a ship. Code `3P` means row 3, port side. Row 1 is nearest the bow (front) |
| Port side / starboard | Left / right side of the ship, facing forward |
| Adjacent tanks | Tanks that share a wall: the other tank in the same row, and the tanks in front and behind on the same side |
| Coating | The tank's inner lining. Each product lists the coatings it accepts |
| Heating | Some tanks have heating coils. Cargo that turns solid when cold needs one |
| Heat sensitive | Cargo that becomes dangerous or spoils when warmed, even by a heated tank next to it |
| Cargo category | A group of similar cargoes. Safety rules are written per category |
| Cargo order | A customer's request to move a volume (m³) of one product between two ports, at a rate per m³, inside a date window |
| Laycan | The date window in which the cargo must be loaded |
| Freight | Money earned: volume × rate |
| Voyage | One trip of one ship: load ports, then discharge ports. Number format `V1-2026-04` |
| Port call | One stop on a voyage, at a port and maybe a terminal |
| Manifest | The official list of cargo loaded at one port call: order, tank, volume, bill of lading |
| Bill of lading (B/L) | The receipt for cargo loaded, one per order per tank |
| Tank cleaning | Washing a tank between cargoes. It costs money and hours |
| Previous cargo | What the tank carried last. Its traces can contaminate the next cargo |

## Order lifecycle

`open` (agreed, no ship yet) → `planned` (assigned to a voyage) → `loaded` (in the ship's tanks) → `delivered`. An open or planned order can be `cancelled`.

Only open orders can be edited.

## Voyage lifecycle

`planned` → `in_progress` → `completed`. A planned or in-progress voyage can be `cancelled`.

## Safety rules

The rules live in two tables that admins can edit on the Safety rules screen.

1. **Compatibility** (`compatibility_rules`): for every pair of previous category and next category, whether the next cargo may go in at all, and if so what cleaning it needs (none, light, standard, full) with its cost in USD and its duration in hours.
2. **Adjacency** (`adjacency_rules`): for every pair of categories, whether they may sit in tanks that share a wall, and why.

Product properties add more rules:

- A product may only go in a tank whose coating is in its `allowedCoatings`.
- A product that `needsHeating` may only go in a tank with `heatingAvailable`.
- A heated cargo must never sit next to a `heatSensitive` cargo.
- A solvent must never sit next to a heated cargo.
- A tank that is out of service cannot be used.

A ship that carries much more on one side than the other leans over, so loads should be balanced between port and starboard.

Tank allocation for planned voyages is still done by hand, outside Tankwise. Planned voyages have orders but no tank loads.
