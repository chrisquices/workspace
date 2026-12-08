# Video tagging pilot

Use sampled frames to suggest tags for the whole video at upload, drawing from Paragon’s approved tag list. Treat these settings as the starting point for the first test.

## Frame sampling

- **Under one minute:** Split the clip into six equal intervals and sample the midpoint of each. For a three-second clip, that gives 0.25, 0.75, 1.25, 1.75, 2.25, and 2.75 seconds. If a clip has fewer than six distinct frames, use the available frames.
- **One minute or longer:** Sample every ten seconds, starting at five seconds. Stop before the end of the clip. A five-minute video yields 30 frames.
- **Resolution:** Start at 384p per frame and preserve the aspect ratio. Use 384 pixels on the short edge for either orientation. The landscape reference image measures 576 × 384 pixels at this size.
- **Sprite sheets:** Pack six consecutive frames per sheet. Use two columns by three rows for landscape and three columns by two rows for portrait. Allow a partial final sheet. A five-minute video yields five sheets.

## Tag weighting note

Use the timestamps of supporting frames to give more weight to tags that recur in widely separated parts of the video. Give less weight to repeated evidence within a single short sequence, such as an opening montage.

## First test

Use a mix of short clips and longer videos with scene changes. Record correct, incorrect, and missed tags, plus processing time and model cost per minute of video.

If important scenes fall between samples, adjust the sampling interval. If the scenes are sampled but details are too small to identify, raise the frame resolution. Check whether the model resizes the full sheet before judging the effective frame resolution.
