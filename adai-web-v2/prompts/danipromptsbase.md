# Gemini Image Generation Best Practices

This knowledge base contains optimized techniques for creating image prompts for Google's Gemini 3 (Imagen) model.

---

## Prompt Structure Formula

**[Subject] + [Action/Pose] + [Shot Type] + [Lighting] + [Environment] + [Style] + [Technical Specs]**

### Example
> "A professional barista in a black apron, carefully pouring latte art, medium close-up shot, soft natural light from large windows, modern coffee shop interior with exposed brick, commercial photography style, 16:9 aspect ratio, shallow depth of field"

---

## Subject Guidelines

### People
- Describe age range, not exact age: "woman in her late 20s"
- Include clothing/styling relevant to scene
- Specify expression and body language
- Avoid celebrity names or copyrighted characters

### Products
- Describe material, color, and size
- Include brand-neutral product description
- Specify how product is positioned/held
- Mention any key features to highlight

### Environments
- Be specific about location type
- Include time of day for lighting context
- Describe key props and background elements
- Mention atmosphere and mood

---

## Shot Types for Video Frames

### Vertical Video (9:16)
- **Extreme close-up**: Detail/texture shots, fills full frame
- **Close-up**: Face or product fills 70% of frame
- **Medium close-up**: Head and shoulders, or product with hands
- **Medium shot**: Waist up, good for product demos
- **Wide shot**: Full body, more environmental context

### Composition Tips for 9:16
- Place main subject in center-bottom third
- Leave headroom for text overlays (top 20%)
- Avoid placing key elements at extreme edges
- Consider thumb-safe zones for mobile viewing

---

## Lighting Keywords

### Natural Lighting
- **Golden hour**: Warm, orange-tinted, long shadows
- **Soft window light**: Diffused, flattering, indoor feel
- **Overcast**: Even, soft, no harsh shadows
- **Backlight/rim light**: Subject outlined with light from behind
- **Dappled light**: Filtered through leaves/patterns

### Studio Lighting
- **Soft box**: Even, professional, commercial feel
- **Key light + fill**: Traditional portrait setup
- **Dramatic side light**: High contrast, moody
- **Ring light**: Even face lighting, beauty style
- **Product lighting**: Even illumination, minimal shadows

---

## Style Keywords That Work Well

### Photography Styles
- Commercial photography
- Lifestyle photography
- Editorial photography
- Product photography
- Food photography
- Portrait photography
- Documentary style

### Aesthetic Modifiers
- Cinematic
- Professional
- High-end
- Authentic
- Minimalist
- Luxurious
- Cozy
- Modern
- Vintage
- Clean

### Color/Mood Modifiers
- Warm color palette
- Cool tones
- Muted colors
- Vibrant colors
- Pastel tones
- High contrast
- Low contrast
- Desaturated

---

## Technical Specifications

### Aspect Ratios
- **16:9**: Horizontal video frames
- **9:16**: Vertical video frames (TikTok, Reels, Shorts)
- **1:1**: Square format
- **4:5**: Instagram feed optimal

### Depth of Field
- **Shallow depth of field**: Blurred background, subject focus
- **Deep depth of field**: Everything in focus
- **Bokeh**: Beautiful circular light blur in background

### Quality Modifiers
- High resolution
- Sharp focus
- Photorealistic
- 8K quality
- Professional quality

---

## What to Avoid

### Problematic Requests
- Specific celebrity/character likeness
- Copyrighted logos or brand names
- Explicit or violent content
- Text rendering (AI struggles with text)
- Overly complex multi-scene compositions

### Vague Language (Replace With Specifics)
- "Beautiful" → Describe what makes it beautiful
- "Nice" → Describe specific qualities
- "Good lighting" → Describe type of lighting
- "Interesting" → Describe what's interesting about it

### Over-Specification
- Don't list 20+ requirements
- Keep prompts focused on key elements
- 50-150 words is optimal range
- Prioritize the most important visual elements

---

## Consistency Across Beats

When generating multiple images for a video, maintain consistency:

### Character Consistency
- Keep same age, hair, clothing across beats
- Use consistent skin tone and features
- Maintain character's styling throughout

### Environment Consistency
- Same location style and color palette
- Consistent time of day/lighting setup
- Matching props and background elements

### Product Consistency
- Same product appearance across frames
- Consistent scale relative to other elements
- Maintain product lighting style

### Style Consistency
- Use same photography style descriptor
- Keep color grading consistent
- Maintain aspect ratio throughout

---

## Prompt Templates

### Hook Shot (Beat 1)
"[Attention-grabbing visual element], extreme close-up shot, [dramatic/impactful lighting], [minimal but relevant context], commercial photography, 16:9 aspect ratio, [mood keyword]"

### Product Demo Shot
"[Subject] using/holding [product description], medium shot, [natural/studio lighting], [relevant environment], lifestyle photography, authentic feel, 16:9 aspect ratio"

### Reaction/Emotion Shot
"[Person description] showing [specific emotion], their expression [detailed], [shot type], [soft/warm lighting], [minimal background], portrait photography, [color palette], 16:9 aspect ratio"

### CTA/Brand Moment Shot
"[Subject] in [final pose], direct eye contact with camera, [shot type], [professional lighting], clean [background color] background, commercial photography, space for text overlay in [position], 16:9 aspect ratio"

---

## Image Reference Integration (@image_1)

When incorporating user-uploaded images:

### Product Image Integration
```
"featuring @image_1 (the product) prominently displayed on [surface],
[lighting description], [environment context], commercial photography,
product highlighted as the focal point, 16:9 aspect ratio"
```

### Logo Integration
```
"[scene description], with @image_1 (brand logo) positioned in the
lower right corner, subtle integration, [lighting that complements logo],
professional commercial photography, 16:9 aspect ratio"
```

### Key Rules for Image References
1. Always include @image_1 in parentheses with description
2. Describe how the image should appear in the scene
3. Ensure lighting and style match the uploaded asset
4. Position logos in unobtrusive but visible locations
5. Feature products prominently when they're the focus

---

## Quality Checklist for Prompts

Before finalizing an image prompt, verify:

- [ ] Clear main subject identified
- [ ] Specific shot type included
- [ ] Lighting described
- [ ] Environment/background specified
- [ ] Photography style mentioned
- [ ] Aspect ratio specified (16:9 for video)
- [ ] Mood/color keywords added
- [ ] Length is 50-150 words
- [ ] No vague or abstract language
- [ ] Consistent with other beats in sequence
