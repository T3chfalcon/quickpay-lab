# Optional: public Storage bucket variant (needs Blaze)

Cloud Storage for Firebase no longer works on the free Spark plan. New default buckets have needed Blaze since 30 Oct 2024, and since 3 Feb 2026 every bucket on a Spark project returns 402/403. So this variant is optional and is NOT part of the main lab.

If your demo project is on Blaze (with a budget alert set), you can add it:

1. Firebase Console > Build > Storage > Get started.
2. Upload a few fake PDFs to `invoices/<uid>/invoice-001.pdf` and one to `internal/admin-payouts.pdf`.
3. Deploy `storage.vulnerable.rules`, show the dump, then deploy `storage.fixed.rules`.

Add this to the build's `firebase.json` when you use it:

```json
"storage": { "rules": "../optional-storage/storage.vulnerable.rules" }
```

## The attack

```bash
BUCKET="your-project-id.firebasestorage.app"
# list everything
curl -s "https://firebasestorage.googleapis.com/v0/b/$BUCKET/o" | jq '.items[].name'
# download one
curl -s "https://firebasestorage.googleapis.com/v0/b/$BUCKET/o/internal%2Fadmin-payouts.pdf?alt=media" -o loot.pdf
```

After the fix, both calls return 403.
