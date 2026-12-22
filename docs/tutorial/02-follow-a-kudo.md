# Quest 2: Follow a Kudo

**Goal:** give Kudos to a work, then follow that one action through every layer it touches.

Kudos are skaddosh's way of saying "this moved me". Behind the button they're an economy with
real rules, so they're the best place to see how the layers fit together.

## 1. Make an account

With the stack from Quest 1 running, sign up from the command line (or at
<http://localhost:3000> if you prefer the page):

```bash
curl -s -X POST localhost:3000/api/auth/sign-up/email \
  -H 'content-type: application/json' -H 'origin: http://localhost:3000' \
  -d '{"email":"ada@example.com","password":"tutorial-password-123","name":"Ada"}'
```

skaddosh asks new accounts to confirm their email. No mail service is configured locally, so the
server prints the email instead. Find the link and open it, keeping the session cookie:

```bash
link=$(docker compose logs web | grep -o 'http://localhost:3000/api/auth/verify-email[^ ]*' | tail -1)
curl -s -c /tmp/skaddosh-cookies -o /dev/null "$link"
curl -s -b /tmp/skaddosh-cookies localhost:3000/api/trpc/kudos.wallet
```

The wallet shows `"hot":25`: every new account gets 25 Kudos to give away.

## 2. Give three Kudos

Pick a published work and send it three Kudos with a note:

```bash
work=$(docker compose exec -T db psql -U skaddosh skaddosh -Atc "select id from work where published limit 1")
curl -s -b /tmp/skaddosh-cookies -X POST localhost:3000/api/trpc/works.sendKudos \
  -H 'content-type: application/json' -H 'origin: http://localhost:3000' \
  -d "{\"json\":{\"workId\":\"$work\",\"amount\":3,\"message\":\"Lovely!\"}}"
```

You should see `{"result":{"data":{"json":{"ok":true}}}}`.

## 3. Follow it through the code

Open `packages/api/src/routers/works.ts` and search for `sendKudos:`. Read it top to bottom with
this map:

1. **`protectedProcedure`** (from `packages/api/src/trpc.ts`) refuses the call unless there's a
   session. The session came from your cookie, through Better Auth (`packages/auth`).
2. **`.input(z.object(...))`** checks the request before any code runs: `amount` must be a whole
   number from `KUDOS.GIVE_MIN` to `KUDOS.GIVE_MAX`. Those constants live in
   `packages/api/src/lib/kudos-economy.ts`, next to every other economy rule.
3. **`db.transaction(...)`** wraps the money movement, so it all happens or none of it does.
4. **`debitHot`** (in `packages/api/src/lib/kudos-ledger.ts`) takes the Kudos with one
   conditional update: `balance - amount ... where balance >= amount`. Two requests racing for the
   same last Kudo can't both win, because only one update matches.
5. **`creditHot`** gives them to the creator, and both helpers write a row to `kudos_ledger`.
6. **The email** to the creator goes out after the transaction, so a slow mail service never
   holds a database lock.

## 4. See the ledger

```bash
docker compose exec -T db psql -U skaddosh skaddosh \
  -c "select kind, delta, currency from kudos_ledger order by created_at desc limit 3"
```

```
     kind     | delta | currency
--------------+-------+----------
 receive      |     3 | hot
 give         |    -3 | hot
 signup_grant |    25 | hot
```

Every balance change has a row, and the rows for one action add up to zero. That's why the rule
in [AGENTS.md](../../AGENTS.md) says Kudos only ever move through `kudos-ledger.ts`.

## Checkpoint

Answer these from the code (answers below):

1. What stops you giving Kudos to your own work?
2. What happens to the ledger if the creator's credit fails halfway?

<details>
<summary>Answers</summary>

1. Before the transaction, `sendKudos` compares the work's creator with the caller and throws
   `BAD_REQUEST` ("You can't give Kudos to your own work.").
2. Nothing is kept: the error rolls back the whole transaction, including the debit and its
   ledger row.

</details>

## Side quest

Give Kudos six times in a row with `"amount":5`. What happens when your balance can't cover it,
and which line produces that message? Then read [docs/kudos.md](../kudos.md) to see how Hot and
Cold Kudos differ.

Tidy up: `rm /tmp/skaddosh-cookies`. Next: [Your first procedure](03-your-first-procedure.md).
