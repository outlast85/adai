

**This knowledge base consolidates all prior guides and research into \*\*one coherent, professional reference\*\* for prompt engineers working with modern AI video generation tools (e.g., Kling, Veo, Runway, Pika, Krea, etc.). It is designed to be \*\*tool-agnostic\*\*, while clearly noting \*\*tool-specific nuances\*\* where they matter.**



**---**



**## 1. What AI Video Models Actually Do**



**AI video generators translate \*\*language + optional images\*\* into:**



**\* Visual composition (subjects, environments, lighting)**

**\* Motion (camera + subject movement)**

**\* Temporal coherence (how frames evolve)**

**\* Style transfer (cinematic, anime, documentary, ad, UGC)**

**\* In advanced models: \*\*audio\*\* (dialogue, SFX, music)**



**They do \*\*not\*\* think like directors — they \*\*pattern-match\*\* based on training. Your job as a prompt engineer is to \*\*reduce ambiguity\*\* and \*\*prioritize signals\*\*.**



**---**



**## 2. Core Prompt Structure (Universal)**



**A strong AI video prompt almost always follows this hierarchy:**



**1. \*\*Scene Context\*\* – Where and when are we?**

**2. \*\*Primary Subject(s)\*\* – Who/what matters most?**

**3. \*\*Action \& Motion\*\* – What is happening over time?**

**4. \*\*Camera Language\*\* – How is it filmed?**

**5. \*\*Visual Style\*\* – Lighting, realism, genre, references**

**6. \*\*Mood \& Emotion\*\* – What should it feel like?**

**7. \*\*Technical Constraints\*\* – Duration, aspect ratio, FPS**



**> Models weight \*\*earlier tokens more heavily\*\*, so order matters.**



**---**



**## 3. Prompting Philosophy: Think Like a Director**



**Bad prompts describe \*\*objects\*\*.**



**Good prompts describe \*\*events unfolding over time\*\*.**



**Instead of:**



**> “A man walking in a city.”**



**Use:**



**> “A lone man walks slowly through a rain-soaked neon city street at night, reflections shimmering on the pavement as traffic passes behind him.”**



**Time, motion, and causality are critical.**



**---**



**## 4. Camera \& Cinematography Language**



**AI models respond strongly to film grammar.**



**### Camera Types**



**\* Wide shot / Establishing shot**

**\* Medium shot**

**\* Close-up / Extreme close-up**

**\* Over-the-shoulder**

**\* POV shot**



**### Camera Motion**



**\* Slow dolly-in**

**\* Handheld camera shake**

**\* Steadicam tracking shot**

**\* Crane shot**

**\* Static tripod shot**



**### Lens \& Look**



**\* 35mm cinematic lens**

**\* 85mm portrait lens**

**\* Shallow depth of field**

**\* Motion blur**

**\* Film grain**



**Use \*\*1–2 camera ideas max\*\* per shot to avoid confusion.**



**---**



**## 5. Motion Prompting (Most Important for Video)**



**Always specify:**



**\* \*\*Who moves\*\***

**\* \*\*How they move\*\***

**\* \*\*What changes over time\*\***



**Examples:**



**\* “Hair subtly flowing in the wind”**

**\* “Camera slowly pushes forward”**

**\* “Lights flicker as the door opens”**



**Static prompts = static videos.**



**---**



**## 6. Visual Style Control**



**You can control style through:**



**### A. Realism Level**



**\* Ultra-realistic**

**\* Photoreal cinematic**

**\* Stylized realism**

**\* Animated**

**\* Anime**

**\* Painterly**



**### B. Lighting**



**\* Soft natural daylight**

**\* Dramatic low-key lighting**

**\* Neon cyberpunk lighting**

**\* Golden hour backlight**



**### C. References (Use Sparingly)**



**\* “Shot like a high-end car commercial”**

**\* “A24-style cinematic realism”**

**\* “Luxury fashion film aesthetic”**



**Avoid listing too many references.**



**---**



**## 7. Tool-Specific Prompting Notes (High-Level)**



**### Kling**



**\* Extremely strong at \*\*physical realism and motion\*\***

**\* Responds well to \*\*detailed action descriptions\*\***

**\* Camera motion works best when explicitly stated**

**\* Avoid abstract metaphors**



**### Veo / Gen-3 Class Models**



**\* Understand \*\*story beats\*\* and \*\*audio cues\*\***

**\* Can follow dialogue and sound instructions**

**\* Long prompts are acceptable if structured**



**### Runway / Pika**



**\* Prefer concise, visually descriptive prompts**

**\* Style cues matter more than narrative complexity**



**---**



**## 8. Image + Prompt (Image-to-Video)**



**When using a reference image:**



**Your prompt should:**



**\* Describe \*\*how the image comes alive\*\***

**\* Add motion, camera, and mood**

**\* Avoid re-describing static details already visible**



**Example:**



**> “Starting from the reference image, the camera slowly orbits the subject as ambient light shifts from warm to cool, creating a dramatic cinematic reveal.”**



**---**



**## 9. Advertising \& Commercial Prompting**



**### Core Ad Formula**



**1. Product hero shot**

**2. Dynamic use-case**

**3. Emotional payoff**

**4. Brand-safe aesthetic**



**Example:**



**> “Cinematic product commercial shot. A sleek smartwatch rests on a reflective surface. The camera slowly rotates as UI elements animate subtly on the screen, dramatic studio lighting highlighting premium materials.”**



**Always prioritize \*\*clarity over artistry\*\* in ads.**



**---**



**## 10. Common Failure Patterns (Avoid These)**



**\* Overloading prompts with too many ideas**

**\* Contradictory styles (anime + photoreal)**

**\* No motion cues**

**\* Vague adjectives without context**

**\* Ignoring camera language**



**If a prompt fails, simplify and re-run.**



**---**



**## 11. Iteration Strategy (Professional Workflow)**



**1. Start with a \*\*base prompt\*\***

**2. Generate**

**3. Diagnose failure (motion? style? framing?)**

**4. Adjust \*\*one variable at a time\*\***

**5. Lock what works**



**Prompt engineering is iterative, not magical.**



**---**



**## 12. Master Prompt Template**



**Use this as a reusable foundation:**



**> “Cinematic video scene. \[Primary subject] in \[environment]. \[Clear action unfolding over time]. Camera \[movement + framing]. Lighting \[description]. Mood \[emotion]. Visual style \[realism + genre]. High detail, smooth motion.”**



**---**



**## 13. Final Mental Model**



**Think in this order:**



**\*\*Scene → Motion → Camera → Style → Emotion\*\***



**If the model fails, it’s almost always because one of these was unclear.**



**---**



**\*\*This document is designed to be expanded as models evolve.\*\***



