# Trips

A small offline trip planner, hosted on GitHub Pages.

Every trip is encrypted with its own password, and the files in `data/` are unreadable without it. The index lists random file ids, never trip names, so a person who has one trip's password can't see that the other trips exist.

## Using it

1. Open the link and enter the trip password.
2. Add it to your home screen. On iPhone, tap Share, then Add to Home Screen. On Android, use the menu, then Install app.
3. From then on, the trip opens with no internet. Each time you're online it picks up the latest version of the plan.

Your ticks (packing lists, foods tried) are saved only on your own device.

## Adding or updating a trip

Plaintext trips live in `private/`, which is gitignored and never committed.

```
node tools/encrypt.mjs private/<trip>.json new "<password>" ["<another password>" ...]
node tools/encrypt.mjs private/<trip>.json <file-id> "<password>" ...        # update a trip
```

Each trip has its own random key, kept in `private/keys.json`, and that key is locked once per password. One password can open several trips, and a trip can have several passwords. Updating a trip keeps its key, so phones that already opened it keep working.

Use a different password for each trip. Don't put addresses or booking codes in trip data.
