# Knowledge Base: AI Video Generator Prompts

## Crafting Effective Prompts for AI Video Generators (Text-to-Video + Image-to-Video)

AI video generators (Google Veo, Kling, Pika, Runway Gen-2+, Krea, Banana, and others) turn text (and sometimes images) into video. Output quality depends heavily on the prompt. This knowledge base explains how to write prompts that behave like "script + direction", with practical structures you can reuse for ads across platforms, industries, and objectives.

---

## 1) Prompt engineering fundamentals for AI-generated video

AI video prompts are the "script + direction" you provide to the model. Strong prompts clearly communicate the scene, subjects, actions, and style so the model can visualize the video you want. Some models can also generate audio (dialogue, SFX, music); many workflows add audio in post.

### 1.1 Key elements to include (the core checklist)

An effective text-to-video prompt usually covers:

- Subject/character: Who or what is the focus (e.g., "a premium smartwatch", "an elderly man in a workshop").
- Action/motion: What happens and how it moves (direction + speed matter).
- Scene/background: Where/when it happens (environment + time of day).
- Visual style + tone: UGC phone footage vs premium studio vs cinematic; realistic vs animated; genre references if helpful.
- Camera framing/movement: Shot type and camera move (close-up, wide, POV; pan, push-in, orbit, tracking).
- Lighting + color: Mood and visibility (golden hour, neon night, soft diffused; cool blues vs warm ambers).
- Audio/dialogue (if supported): "Character says: '...'", "Audio: waves + wind (no music)".

### 1.2 Write like a director (natural language, not keyword soup)

- Prefer clear sentences that describe a shot or beat.
- Keep it concrete and filmable: describe what you would see/hear.
- Be specific about the essentials, but do not micromanage every frame.
- Iterate: start simple, then add one constraint at a time to fix issues.

### 1.3 Balance specificity with openness

Be explicit about critical details (subject, action, setting, style). Avoid extremely long prompts that try to control everything; models can drift or get confused. Treat prompts as drafts and refine.

### 1.4 Example: vague vs specific

- Weak: "A product shot."
- Strong: "Close-up of a stainless steel water bottle on a minimalist white surface with soft diffused lighting from the left. The camera does a slow 360-degree orbit around the bottle."

Expected output: a clean, professional product showcase with controlled lighting and a smooth rotation.

---

## 2) Structuring text-to-video prompts (reusable templates)

### 2.1 Minimal template (fast iteration)

Use this for quick testing:

`FORMAT: [9:16 or 16:9]. SUBJECT: [...]. ACTION: [...]. SETTING: [...]. CAMERA: [...]. LIGHTING: [...]. STYLE: [...]. PACE: [...]. AUDIO (optional): [...].`

### 2.2 Production template (best for consistent results)

Copy/paste and fill:

```
GOAL: [ad / story / product demo] for [product/brand] targeting [audience].
FORMAT: [9:16 vertical / 16:9 horizontal]. LENGTH: [6-12s per clip].
HOOK (0-2s): [pattern interrupt / problem / curiosity].

SCENE: [location], [time of day], [mood].
SUBJECT: [who/what], wardrobe/props.
ACTION: [what happens], clear cause->effect.
PRODUCT VISIBILITY: [how/when product appears], close-ups if needed.

CAMERA: [shot type] + [movement] + [lens/feel if relevant].
LIGHTING: [soft daylight / harsh neon / studio key light], color palette.
STYLE: [UGC iPhone / cinematic / animation], texture/grain if desired.

AUDIO (if supported): Dialogue: "[line]". SFX: [...]. Music: [... or none].
TEXT: avoid readable in-video text (add captions/CTA in post if possible).
```

### 2.3 Multi-shot prompts (simple cuts, if the model can handle them)

Write short shot descriptions separated by transitions:

```
Shot 1: [subject/action/setting/camera]
Cut to: [new subject/action/camera]
Cut to: [close-up demo]
Final: [logo/CTA space]
```

If your model struggles with cuts, generate each shot as a separate clip and edit together.

### 2.4 Aspect ratio and framing

Explicitly request the intended format:

- "Vertical 9:16, optimized for mobile viewing" (TikTok/Reels/Shorts).
- "Horizontal 16:9" (YouTube standard ads).

---

## 3) Technical prompting tips (common pitfalls)

- Avoid exact counts: models often fail at precise numbers ("5 cats"). Prefer "several" or fix in post.
- Use brand names/trademarks cautiously: logos and exact marks often warp or get filtered; describe the style instead.
- Treat in-video text as risky: many models produce gibberish text. Prefer adding captions/CTA in post.
- Negative prompts (if available): use to reduce unwanted artifacts (e.g., "no watermark, no unreadable text, no extra limbs").
- If negative prompts are not supported: phrase positives ("empty street with no people visible") instead of "no people".

---

## 4) Image-to-video prompting (image + prompt)

When you provide a reference image, the image already defines the static content. Your prompt should focus on motion and changes.

### 4.1 Rules of thumb

- Focus on movement: subject motion, environment motion, camera motion.
- Do not repeat what the image already shows; describe what changes over time.
- Stay consistent with the image: do not introduce conflicting subjects (e.g., prompting a different person/outfit).

### 4.2 Image-to-video prompt formula

`SUBJECT motion + BACKGROUND motion + CAMERA motion`

Example:

"The person slowly raises their hand and waves. Curtains move gently from a breeze. The camera circles from left to right in a smooth orbit, keeping the face in focus."

Expected output: the image animates with believable motion layered on top of the reference frame.

---

## 5) Advanced prompting techniques

### 5.1 Cinematography vocabulary (more control)

Use film terms for predictable results:

- Shot types: close-up, medium, wide, overhead, POV, drone/aerial.
- Moves: push-in, pull-out, pan, tilt, orbit, tracking, whip pan, rack focus.
- Lenses/looks: shallow depth of field, macro, fisheye, handheld micro-shake.

### 5.2 Lighting and color mastery

Lighting words often change quality dramatically:

- "soft diffused morning light", "golden hour", "neon-lit night", "chiaroscuro shadows".
- Specify a palette if needed: "cool blues and blacks", "warm amber highlights".

### 5.3 Style and genre references

If the model recognizes it, referencing a style can steer tone:

- "documentary handheld", "music video aesthetic", "film noir", "1980s VHS look".

Pair style with matching content cues (e.g., symmetrical composition for certain stylized looks).

### 5.4 Iterative refinement workflow

1) Generate with a simple prompt.
2) Diagnose one issue (lighting, framing, action clarity, pacing).
3) Add one fix in the next prompt.
4) Save winning prompts as templates.

### 5.5 Know your tool's limits

Different models excel at different things (duration, motion, faces, text). If a model struggles with text, plan to add text later. If it struggles with faces, avoid face-critical scripts or keep faces in short shots.

---

## 6) Crafting prompts for advertising videos

Ads require director thinking (visuals) plus marketer thinking (platform, audience, objective). Your prompt should reflect the platform's pacing and the campaign goal.

### 6.1 Platform and format guidance

#### TikTok and Reels (vertical short-form)

- Format: 9:16, fast pacing, hook in the first 1-2 seconds.
- Often works best with native-feel creator content (UGC look).
- Plan to add captions/CTA in post (and keep UI safe zones in mind).

Example prompt (TikTok quick tips style):

"20-second vertical TikTok-style video. Jump-cut montage of a student in 5 quick scenes, each showing a productivity tip. Energetic edits, emoji reactions, upbeat music vibe. Final scene: the student gives a thumbs-up to camera."

Expected output: a fast, native-feel vertical montage with strong pacing and clear scene variety.

#### YouTube (Shorts vs standard)

- Shorts: similar to TikTok/Reels but can be more educational.
- Standard ads: often 16:9; can be more cinematic; hook early (first 5 seconds).

Example prompt (YouTube Short educational):

"60-second YouTube Short, informative style. A friendly spokesperson explains how AI video generators work in three points. Clear narration tone, bold on-screen callouts, subtle upbeat background music. Vertical framing with centered graphics."

Expected output: a clear explainer with readable pacing and centered visuals for mobile viewing.

#### Instagram Reels (aesthetic lifestyle)

Example prompt (lifestyle/fashion reel):

"15-second vertical Instagram Reel. Overhead shot of a stylish cafe table with latte art and a journal. Quick cuts of hands arranging a cozy morning flatlay in stop-motion style. Warm natural light, calm lo-fi music vibe. Leave clean space at the bottom for captions."

Expected output: an aesthetic, calming reel with visually pleasing composition and a caption-safe layout.

#### Facebook/LinkedIn (clarity and captions)

Autoplay/mute is common: prompt for strong visuals and plan captions/subtitles in post. Tone is usually clearer and more professional than TikTok.

### 6.2 Industry-specific prompt examples

#### Tech (sleek product launch)

Prompt:

"In a dark studio, a sleek new smartphone emerges from shadow into a dramatic spotlight, rotating slowly to showcase its design. Cinematic low-angle shots, subtle fog backlight, cool blue-and-black palette, premium tech aesthetic. Leave space for feature callouts."

Expected output: a premium, cinematic product reveal suitable for a tech launch.

#### Fashion (runway feel)

Prompt:

"A model in a flowing red evening gown strides down a runway in slow motion as the fabric billows. Camera alternates between a front tracking shot and a side profile view. Glam spotlights, soft-focus crowd and camera flashes."

Expected output: a glamorous runway-style clip emphasizing fabric motion and elegance.

#### Food and beverage (sensory close-ups)

Prompt:

"Overhead close-up of a vibrant smoothie bowl. Colorful fruit arranged on top. A hand drizzles honey in slow motion, glistening in bright natural daylight. Slight camera tilt then quick zoom-in to the honey pour."

Expected output: an appetizing, social-friendly food clip with texture and color emphasis.

#### Finance/fintech (trust + clarity)

Prompt:

"A stressed small business owner sits at a messy desk with receipts in cool muted light. Cut to: the same owner in a neat workspace using a finance app on a laptop in warm light. Clean infographic-style chart rises above the screen. End on a calm confident smile with space for logo and CTA."

Expected output: a problem->solution transformation that feels professional and trustworthy.

### 6.3 Objective-specific prompt examples

#### Brand awareness (storytelling)

Prompt:

"A weathered sea captain stands at the helm of an old fishing boat at stormy twilight. Cinematic close-up on his face as he speaks a calm line about resilience. Waves crash, wind howls, deep blues with warm amber highlights. End with a simple logo fade-in."

Expected output: an emotional, cinematic micro-story that builds brand vibe more than hard-selling.

#### Lead generation (direct response)

Prompt:

"30-second direct-response ad. Scene 1: frustrated person overwhelmed by paperwork in a small office (desaturated). Scene 2: they use a mobile app; the room becomes tidy and bright. Scene 3: close-up of the phone with a clean UI. Final: space for 'Start free trial' CTA."

Expected output: a clear before/after with a strong CTA beat designed for conversions.

#### Product showcase (feature highlight)

Prompt:

"Clean white studio. A premium smartwatch rotates in a slow 360-degree orbit. Close-up on the watch face showing a fitness app, then a side profile shot highlighting the thin body. Soft studio lighting with gentle reflections, pristine white and silver palette. Leave space for feature text overlays."

Expected output: a polished, traditional product demo emphasizing design and features.

---

## 7) Quick troubleshooting (prompt fixes)

- Boring start -> force a hook at 0-2 seconds (pattern interrupt, problem, odd satisfaction).
- Too polished for short-form -> ask for UGC phone look, handheld, natural imperfect lighting.
- Product unclear -> request close-ups and simple hand actions; keep packaging readable; add brand text in post.
- Faces/hands distort -> simplify choreography; shorter close-ups; avoid complex gestures.
- Flicker/jitter -> request stable exposure and consistent lighting.
- Text is gibberish -> do not generate text in-video; add captions/CTA later.

---

## 8) Checklists

### Before generating

- Do you specify format (9:16 or 16:9) and length?
- Is the first 1-2 seconds designed as a hook?
- Is the action concrete and visual?
- Is the style aligned to platform (UGC vs premium)?
- Did you avoid relying on AI-generated logos/text?

### Before publishing

- Add real captions/CTA in your editor.
- Add licensed music/SFX/voiceover as needed.
- Edit for retention (remove dead time, keep cuts tight).

---

## Sources (web + public references used earlier)

- Shopify: TikTok Ads best practices (hook in first 2 seconds, TikTok-native feel, UGC, compelling offer). `https://www.shopify.com/blog/tiktok-ads`
- Sprout Social: Instagram/Facebook Reels guidance (9:16, short-form; notes about safe zones and overlays). `https://sproutsocial.com/insights/instagram-reels/`
- khanof89/awesome-video-prompts (structured prompt blocks and examples). `https://github.com/khanof89/awesome-video-prompts`
- nateraw/stable-diffusion-videos (multi-prompt video workflows). `https://github.com/nateraw/stable-diffusion-videos`
- video-db/PromptClip (prompting video for social-media trailer moments). `https://github.com/video-db/PromptClip`
- dair-ai/Prompt-Engineering-Guide (general prompt engineering foundations). `https://github.com/dair-ai/Prompt-Engineering-Guide`

