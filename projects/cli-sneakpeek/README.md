# SneakPeek

SneakPeek creates one preview from a local image, video, audio file, or document. It runs offline.

## Create a WebP thumbnail

From the project folder, run the built executable with an input image and an output path.

```sh
./dist/sneakpeek --input "photo.jpg" --output "thumbnail.webp" --overwrite-output false --type static-from-image --width 640 --height auto --fit contain --quality 85
```

The thumbnail keeps the source aspect ratio. If the output file already exists, the command leaves it untouched.

Use `./dist/sneakpeek --help` for the available operations and `./dist/sneakpeek --describe` for the full [contract](contract.yaml).
