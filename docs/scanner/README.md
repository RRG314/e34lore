# Part Scanner

The [Part Scanner](https://e34lore.com/scanner) identifies possible BMW components from a photo or a readable marking. It uses the selected E30, E34 or E36 vehicle context.

1. Add one clear photo of a single part. Add another angle of the same part if needed. When the photo comparison is inconclusive, the scanner checks for readable markings.
2. Compare the suggestions with the catalog drawing and the part number. A visual match gives a component category. Check the OEM identity and applicability against the catalog.
3. Open the part's Workshop location or service reference. Signed-in members can save the result and choose whether to save the photos in My Garage.

The browser prepares photos, runs the comparison, and reads markings. Scanner drafts and saved results have separate storage. Uploads happen when the member saves photos or chooses to contribute an image. Shared reference photos require separate permission and review.

## Source and validation

| Area | Location |
| --- | --- |
| Capture, comparison, and saved-scan context | [Scanner source](../../src/scanner) |
| Reference images, labels, and provenance | [Scanner data](../../data/scanner) |
| Upload ownership and review | [Scanner media function](../../supabase/functions/scanner-media), [Policy checks](../../tests/scanner-photo-contributions.sql) |

Use the [contribution guide](../../CONTRIBUTING.md) for corrections and image submissions.

## Coverage

Catalog search and photograph recognition have different coverage. Any imported, active catalog number can be looked up. The photograph library currently contains 25 component photographs across 19 types and five rejection examples. These images support category comparisons. They do not establish individual BMW ordering numbers. A separate silhouette check can suggest a driveshaft center support when its bearing opening and both mounting slots are visible on a plain light background.

Ten types still lack indexed recognition photographs: center supports, flex discs, engine mounts, wheel hubs, belt pulleys, brake discs, radiators, hoses, injectors, and sensors. Some have comparison pictures or text descriptions. Those sources do not establish reliable photo recognition. Body panels, cabin trim, connectors, individual fasteners, and other catalog items also need more specific categories and verified reference sets.

Each new reference needs a reviewed label, a reusable license, source attribution, an image hash, and an object group. Several angles of the same physical item belong in the same group. Keep test photographs outside the reference library. Do not import private garage photographs or treat an owner's part-number selection as a verified training label. Shared member photographs need consent, moderator review, and a current withdrawal check before dataset use.

## Testing

In the demo, use a sample catalog number to try the marking-to-catalog flow. In a full scanner evaluation, keep reference and test photos of different physical parts in separate sets. Include close lookalikes and unknown parts. Check category recognition separately from exact-number matches, and measure cold and warm performance on physical phones.

Before testing photo recognition in a fresh checkout, prepare the browser runtime with `node scripts/prepare-scanner-runtime.mjs`. The ordinary demo downloads the pinned image encoder when needed. A full reference preview can use an existing local model cache. Both process photos on the device.

Check the indexed files and list the remaining category gaps without loading model weights:

```sh
node tools/scanner/build-licensed-family-index.mjs --check
```

To rebuild the library, supply a local copy of the pinned [CLIP model](https://huggingface.co/Xenova/clip-vit-base-patch32/tree/6b7c523703ae26e39be4b03774966f8571c7f523). The command verifies the quantized image encoder's hash, uses two CPU threads, and runs without network access.

```sh
node tools/scanner/build-licensed-family-index.mjs --model /path/to/clip-model
```

The [evaluation manifest](../../data/scanner/licensed-family/evaluation-sources.json) records image sources, licenses, expected categories, and development or validation partitions. Downloaded images and evaluation receipts stay under the ignored `work/` directory.

```sh
node tools/scanner/fetch-family-evaluation.mjs \
  --manifest data/scanner/licensed-family/evaluation-sources.json \
  --directory work/scanner/evaluation

node tools/scanner/evaluate-licensed-families.mjs \
  --manifest data/scanner/licensed-family/evaluation-sources.json \
  --directory work/scanner/evaluation \
  --model /path/to/clip-model \
  --output work/scanner/evaluation-run
```

The evaluator uses the browser's framing, center-support check, and category policy. It rejects source, byte-hash, and known object-group overlap between reference and evaluation sets. Results report category precision, recall, and unknown rejection by partition. Exact-OEM and physical-phone accuracy remain separate measurements. After inspecting a validation photo during policy development, treat it as a regression for subsequent tuning.
