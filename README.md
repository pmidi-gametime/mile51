# MILE 51 (Phase 0 + Phase 1 Vertical Slice)

3D first-person survival horror / retail & desert cleanup sim built with zero-build ES Modules + Three.js (`0.170.0`), procedural `CanvasTexture` art, and Web Audio API sound synthesis (no Node/npm or image-gen quota required).

## Running Locally

```bash
cd /Users/paulmiddleton/Documents/mile51
python3 -m http.server 5173
```

Open `http://localhost:5173` in Chrome, Edge, or Firefox.

## Controls
- **WASD:** Move | **Shift:** Sprint | **Mouse:** Look (click canvas to lock cursor)
- **F:** Toggle built-in Flashlight
- **E:** Interact (Phone, Register, Specimen Bags, Mini Fridge, Chores, Walk-In Freezer)
- **1 / 2 / 3:** Select Inventory Slot | **Left Click:** Fire Weapon | **R:** Reload
- **Esc:** Pause Menu

## Included in Phase 0 + Phase 1
- **Intro Cutscene + Days 1–4** (plus Day Select buttons on the Title Screen for quick testing)
- **Store Operations:** Clock-In/Out (`5446`), Customer Checkout, Shelf Restock, Bathroom Cleaning, Trash to Back Dumpster, Blood Mess Cleanup
- **Capture & Containment:** Tranq Pistol (2 hits = live `$1,500`), Double-Barrel Shotgun (for Armored variant = `$500`), Specimen Bags, Walk-In Freezer (90s decay timer), Cleaner 1-call/day limit (`555-0151`)
- **Sanity & Glitches:** Front-Desk Mini Fridge (Water/Cigarettes) + collision-validated micro-teleport glitches
