# Access Lens

A small multi-agent accessibility review demo. The app collects a limited page evidence snapshot, sends the same snapshot to three accessibility perspectives through Verda Inference, checks model evidence against the snapshot, and turns supported findings into design and engineering actions.

## Run

1. Copy `.env.example` to `.env`.
2. Set `VERDA_INFERENCE_API_KEY` and an enabled `VERDA_MODEL` in `.env`.
3. Run `npm start` and open `http://localhost:4173`.

Without an API key, the app uses a clearly marked evidence-only preview, not a model-generated report.

## Limits

This prototype inspects a page's fetched HTML. It does not execute the site's JavaScript, operate a real screen reader, or certify WCAG conformance. Findings are estimates that should be reviewed by people with relevant access needs.
