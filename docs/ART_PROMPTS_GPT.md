# GPT 이미지 생성용 프롬프트 (배경·보스 추가)

ChatGPT(이미지 생성)에 그대로 붙여 넣어 쓰는 프롬프트 모음이다. 화면 테마는 **1안: 브론즈·명조**
(짙은 갈색, 바랜 금색 테두리, 채도 낮은 세이지·황토·회청 버튼)이고, 그림도 이 색감에 맞춘다.
기존 그림의 규격·규칙은 [ART_SPEC.md](ART_SPEC.md), [ART_SPEC_IDLE.md](ART_SPEC_IDLE.md),
[ART_SPEC_RAID.md](ART_SPEC_RAID.md)를 따른다.

프롬프트는 이미지 모델이 더 정확하게 따르도록 **영어**로 적었다. 각 프롬프트의 뜻은 표에 한국어로 적어 두었다.

## 1. 쓰는 순서

1. 새 대화를 연다. 화풍을 맞추려고 **참고 그림 2장을 첨부**한다.
   - 배경용: `apps/mobile/assets/art/scene/library.jpg`
   - 보스용: `apps/mobile/assets/art/monsters/procrastination_turtle.png`. 요일 보스는 원래 몬스터 그림도 함께 첨부한다(3-1 표 참고).
2. 첫 메시지로 **2장 공통 스타일**을 보낸다. 그다음부터는 한 메시지에 그림 **1장**씩 요청한다.
3. 마음에 드는 그림이 나오면, 다음 요청 끝에 `Same style, palette and line weight as the previous image.`를 붙인다.
4. 받은 그림은 아래 표의 **파일 이름**으로 저장해서 저장소의 `.art/inbox/` 폴더에 넣는다. 이 폴더는 git에 올라가지 않는다.
   - 그다음 Claude에게 "inbox 정리해"라고 말하면 Claude가 다음을 처리한다.
   - 크기 맞추기: 배경 1080×1920, 보스 768×768
   - 압축: JPG 350KB, PNG 200KB 이하
   - 투명 배경 정리
   - 제자리 복사와 코드 연결
5. 글자, 숫자, 로고가 들어간 그림은 쓰지 않는다. 문구는 앱이 넣는다.

## 2. 공통 스타일 (첫 메시지)

```text
You are drawing art for an original mobile idle RPG about studying for exams.
Art style for every image in this chat:
- Hand-drawn 2D cartoon illustration, cozy warm fantasy, clean dark-brown outlines, soft cel shading.
- Muted, low-saturation earthy palette: bronze, aged gold, ochre, sage green, slate blue, dusty red, warm candlelight.
  Nothing neon, nothing oversaturated.
- Theme: study objects (books, scrolls, quills, ink, clocks, calendars, desks, lamps) turned into fantasy places and creatures.
- Cute but readable silhouettes. Gentle humor, never scary or gory.
- Absolutely no text, letters, numbers, logos, watermarks or UI elements in the image.
- Original designs only. Do not imitate any existing game, anime, studio or franchise.
Match the style of the attached reference images. Reply "OK" and wait for my requests.
```

## 3. 배경 (전투 장면)

### 규격과 구도

- 세로 9:16 이미지, 투명 배경 아님. 저장할 때는 JPG로 저장하고, 1080×1920 맞추기는 Claude가 한다.
- 구도는 v4 시안 배치에 맞췄다.
  - 위쪽 약 25%: 보스 이름과 HP 막대가 올라간다. **어둡고 단순하게** 그린다.
  - 왼쪽·오른쪽 가장자리 약 15%: 아이콘 줄이 올라간다. **단순하게** 그린다.
  - 가운데~아래 사이: 캐릭터(왼쪽)와 보스(오른쪽)가 설 **평평하고 넓은 바닥**.
  - 아래쪽 약 20%: 퀘스트 막대와 스킬 버튼이 올라간다. **단순한 바닥**으로 그린다.
- 인물이나 몬스터는 그리지 않는다. 앱이 위에 올린다.

### 공통 구도 문장 (모든 배경 프롬프트 끝에 붙인다)

```text
Composition rules: vertical 9:16 full-bleed background for a mobile battle screen, no characters or creatures.
Top 25%: darker and simple (UI will sit there). Left and right 15% edges: calm, low detail.
Middle band: a wide, flat, open floor where a hero stands on the left and a big boss on the right, eye-level side view.
Bottom 20%: plain floor continuing, low detail. Keep the center uncluttered. Soft depth, warm light source.
```

### 배경 목록

요일마다 그날의 보스(3-1장)에 어울리는 무대 7장과, 어디서나 쓸 수 있는 무대 2장이다.

| 파일 이름 | 요일 / 쓰임 | 뜻 |
| --- | --- | --- |
| `stage_sun.jpg` | 일 · 졸음 슬라임 킹 | 달빛 드는 기숙사 탑 꼭대기 방 |
| `stage_mon.jpg` | 월 · 월요병 골렘 | 안개 낀 새벽 성문 앞 마당 |
| `stage_tue.jpg` | 화 · 미루기 대왕거북 | 이끼 낀 달력 돌판이 있는 느린 연못 정원 |
| `stage_wed.jpg` | 수 · 잡념 박쥐 군주 | 종이 쪽지가 떠다니는 소용돌이 동굴 |
| `stage_thu.jpg` | 목 · 알림 유령 여왕 | 붉은 등불 점이 켜진 오래된 복도 |
| `stage_fri.jpg` | 금 · 불금 임프 대장 | 저녁 축제 골목, 종이 등 |
| `stage_sat.jpg` | 토 · 주말 소파 거인 | 담요와 쿠션이 쌓인 거대한 거실 홀 |
| `stage_clock.jpg` | 공용 · 레이드 | 시계탑 내부, 톱니바퀴와 진자 |
| `stage_ink.jpg` | 공용 · 세션 | 잉크 늪, 종이 연잎, 등불 |

각 프롬프트 뒤에 위의 **공통 구도 문장**을 붙여서 보낸다.

```text
[stage_sun] A moonlit attic dormitory at the top of a wizard school tower: sloped wooden beams, round window with a full moon,
stacks of pillows and folded blankets along the walls, a sleepy blue-violet night mood with one warm candle glow.
```

```text
[stage_mon] A foggy courtyard in front of a castle gate at early dawn: cold grey-blue mist, wet cobblestones, iron lanterns
still lit, a few abandoned briefcases and book satchels by the wall, slightly gloomy but soft.
```

```text
[stage_tue] A slow, quiet pond garden: mossy stone slabs carved like calendar pages, lily pads, willow branches,
an old wooden footbridge in the far back, afternoon amber light, lazy and calm mood.
```

```text
[stage_wed] A swirling cavern of thoughts: curved rock walls with spiral patterns, loose paper notes floating in the air,
faint glowing dust, dim teal and bronze light, slightly dreamy.
```

```text
[stage_thu] A long old manor corridor at night: wallpaper, framed empty portraits, many tiny round lamps glowing dusty red
along the walls like little dots, cool shadows, playful-spooky rather than scary.
```

```text
[stage_fri] An evening festival alley in a fantasy town: strings of paper lanterns, wooden stalls with closed shutters,
warm orange glow against a dusk-purple sky, festive but muted colors.
```

```text
[stage_sat] A giant cozy living-room hall: an enormous sofa in the far back, piles of blankets and cushions,
a big rug as the floor, afternoon sunlight through tall curtains, warm lazy weekend mood.
```

```text
[stage_clock] Inside a clock tower: huge bronze gears on the back wall, a slow pendulum, wooden walkway floor,
shafts of dusty golden light from a high window, tense but warm.
```

```text
[stage_ink] An ink marsh: dark blue-black still water, floating paper lily pads, crooked quill-shaped reeds,
small lanterns on posts, misty night, calm and mysterious.
```

## 4. 보스

### 규격

- 정사각형 1:1, **투명 배경 PNG**. 768×768 맞추기는 Claude가 한다.
- **왼쪽을 바라보게** 그린다. 캐릭터가 왼쪽에 선다.
- 전신이 다 보이게 그리고, 발은 그림 아래쪽 가장자리 근처(여백 약 8%)에 오게 한다.
- 한 마리만, 배경·바닥 그림자·글자 없이 그린다.

### 공통 보스 문장 (모든 보스 프롬프트 끝에 붙인다)

```text
Boss sprite rules: single full-body creature, facing LEFT, side three-quarter view, centered, feet near the bottom edge
with about 8% margin, whole body visible, transparent background, no ground, no shadow, no text.
Bigger and more imposing than a normal monster, but still cute and comedic. Clear silhouette readable at 96px.
```

투명 배경이 안 나오면 `plain flat light grey background`로 바꿔서 받는다. 배경은 Claude가 지운다.

### 4-1. 요일 보스 (먼저 할 것)

[ART_SPEC_RAID.md](ART_SPEC_RAID.md) 1장의 7마리다. 지금은 일반 몬스터 그림을 대신 쓰고 있다.
**원래 몬스터 그림을 같이 첨부**해서, 그 몬스터의 "왕" 버전으로 키운다.

| 파일 이름 | 이름 | 같이 첨부할 원래 몬스터 |
| --- | --- | --- |
| `daily_sun.png` | 졸음 슬라임 킹 | `monsters/drowsy_slime.png` |
| `daily_mon.png` | 월요병 골렘 | `monsters/couch_golem.png` |
| `daily_tue.png` | 미루기 대왕거북 | `monsters/procrastination_turtle.png` |
| `daily_wed.png` | 잡념 박쥐 군주 | `monsters/stray_thought_bat.png` |
| `daily_thu.png` | 알림 유령 여왕 | `monsters/notification_ghost.png` |
| `daily_fri.png` | 불금 임프 대장 | `monsters/phone_imp.png` |
| `daily_sat.png` | 주말 소파 거인 | `monsters/couch_golem.png` |

```text
[daily_sun] The "king" version of the attached slime: a huge yawning lavender slime with droopy eyes, a nightcap
shaped like a small crown, several Z-shaped bubbles floating up, a tiny royal cape.
```

```text
[daily_mon] The "king" version of the attached couch golem: a slumped golem carrying a work briefcase,
dark circles under its eyes, a small dented crown, heavy tired posture.
```

```text
[daily_tue] The "king" version of the attached turtle: a giant tortoise whose thick shell is a stack of old calendar pages,
a relaxed sleepy face, a small tilted crown, moss on the shell edges.
```

```text
[daily_wed] The "king" version of the attached bat: a large bat lord with wings spread wide, glowing spiral patterns
on the wing membranes, tiny crown, mischievous grin.
```

```text
[daily_thu] The "king" version of the attached ghost: a translucent ghost queen wearing a crown made of small glowing
dusty-red dots, flowing veil-like tail, haughty pose.
```

```text
[daily_fri] The "king" version of the attached imp: an imp chief holding two softly glowing blank smartphones,
a party cape with confetti, cheeky grin, small horns with a crown between them.
```

```text
[daily_sat] A giant couch titan based on the attached couch golem: an enormous sofa-bodied giant wrapped in blankets
and cushions, holding a TV remote like a scepter, sleepy satisfied face.
```

### 4-2. 새 보스 (추가용)

공부를 방해하는 습관을 몬스터로 만든 새 보스 8마리다. 레이드, 주간 보스, 보스 도감 확장에 쓴다.
할당량을 채운 뒤의 **추가 전투** 상대로 쓴다(30분마다 한 마리, 나오는 순서는 `features/art/images.ts`의 `OVERTIME_BOSSES`).

| 파일 이름 | 이름(가제) | 뜻 |
| --- | --- | --- |
| `boss_scroll_serpent.png` | 무한 스크롤 뱀 | 몸통이 끝없이 이어지는 피드 띠인 뱀 |
| `boss_cram_minotaur.png` | 벼락치기 미노타우로스 | 밤샘으로 눈이 충혈된, 책더미를 든 황소 전사 |
| `boss_perfection_knight.png` | 완벽주의 거울 기사 | 거울 갑옷, 끝없이 자기를 고치는 기사 |
| `boss_excuse_chameleon.png` | 핑계 카멜레온 | 몸 색이 계속 바뀌는 카멜레온, 혀에 쪽지 |
| `boss_snack_ogre.png` | 야식 오우거 | 잠옷 차림, 간식 봉지를 든 오우거 |
| `boss_burnout_golem.png` | 번아웃 잿더미 골렘 | 다 탄 양초와 재로 된 골렘, 가슴에 꺼져 가는 불씨 |
| `boss_wrong_skeleton.png` | 오답 해골왕 | 빨간 X 표시가 그려진 답안지 망토의 해골 왕 |
| `boss_tomorrow_sphinx.png` | 내일의 스핑크스 | 모래시계를 품고 "내일 하자"고 속삭이는 스핑크스 |

```text
[boss_scroll_serpent] A long serpent whose body is an endless ribbon of blank glowing feed cards looping in coils,
hypnotic spiral eyes, small crown fin, lazy smug expression.
```

```text
[boss_cram_minotaur] A minotaur warrior who stayed up all night: bloodshot tired eyes, messy fur, carrying a tower of books
on one shoulder and a giant pencil as a weapon, coffee-stain marks on its armor.
```

```text
[boss_perfection_knight] A knight in polished mirror armor covered with tiny patches and rivets from endless fixing,
holding a small file and a magnifying-glass shield, stiff nervous pose.
```

```text
[boss_excuse_chameleon] A large chameleon whose skin shifts in muted color patches, a curled tail, long tongue holding
a folded blank note, innocent shifty eyes.
```

```text
[boss_snack_ogre] A chubby ogre in pajamas and slippers, hugging a big bag of snacks, crumbs on its belly,
a small moonlit glow on its face as if from a fridge light.
```

```text
[boss_burnout_golem] A golem made of melted candles and grey ash, wisps of smoke, a faint dying ember glowing
in its chest, slow heavy posture, sad but not scary.
```

```text
[boss_wrong_skeleton] A comedic skeleton king wearing a cape made of graded answer sheets covered only with red X marks
(no letters or numbers), a bent crown, rattling bones, dramatic pose.
```

```text
[boss_tomorrow_sphinx] A calm sandstone sphinx holding a large hourglass between its paws, half-closed persuasive eyes,
wearing a scarf of loose calendar pages, sand trickling down.
```

### 4-3. 분노 모습 (선택)

보스마다 하나씩 더 만들 수 있다. 시험일이 가까운데 진도가 늦을 때 쓰는 모습이다.
원본 보스 그림을 첨부하고 아래 문장을 보낸다. 파일 이름은 원본 뒤에 `_enraged`를 붙인다(예: `daily_tue_enraged.png`).

```text
Same creature as the attached image, same pose, size and framing, but enraged: glowing angry eyes,
dusty-red aura around the body, steam puffs, slightly darker shading. Transparent background, facing left, no text.
```

### 4-4. 시험의 군주 리뉴얼 (5장 세트)

**2026-12-07 반영 완료.** 5장 모두 들어가 있다(`assets/art/boss/`, `assets/art/scene/boss-arena*.jpg`).
다시 그릴 때만 아래를 쓴다.

예전 그림(OMR 골렘)은 밋밋하고 오른쪽을 봐서 코드가 좌우를 뒤집어 썼다. 무대(교실)와 아이콘(마감 드래곤
수집품을 빌려 씀)도 보스와 따로 놀았다.
그래서 **보스·분노 모습·무대 2장·아이콘을 한 세트로** 같은 대화에서 만든다. 마지막 보스라 이 세트만은
귀여움보다 **위엄과 힘**이 먼저다.

| 순서 | 파일 이름 | 무엇 | 바꾸는 것 |
| --- | --- | --- | --- |
| 1 | `boss.png` | 시험의 군주 (평소) | `boss/boss.png` |
| 2 | `boss-enraged.png` | 분노한 시험의 군주 | `boss/boss-enraged.png` |
| 3 | `boss-arena.jpg` | 레이드 무대: 시험의 왕좌 홀 | `scene/boss-arena.jpg` (지금은 교실) |
| 4 | `boss-arena-enraged.jpg` | 분노 무대: 같은 홀, 붉은 폭풍 | 분노 때 쓰던 `stage_clock.jpg` 대신 |
| 5 | `raid_icon.png` | 군주 얼굴 아이콘 | 레이드 줄·탭의 마감 드래곤 그림 대신 |

**쓰는 순서**

1. 새 대화를 연다. 참고 그림으로 `monsters/procrastination_turtle.png`(화풍)와 `scene/library.jpg`(배경 화풍)를
   첨부하고, 2장 **공통 스타일** 메시지를 보낸다.
2. 아래 **설정 메시지**를 보낸다. 군주의 생김새를 먼저 정해 두어 5장이 같은 인물로 나오게 한다.
3. 1번부터 차례로 한 장씩 요청한다. 2번과 5번은 1번 그림을 첨부한다.
   마음에 들지 않으면 같은 대화에서 `Another version, more majestic.`으로 다시 받는다.
4. 받은 그림을 위 파일 이름으로 `.art/inbox/`에 넣고 "inbox 정리해"라고 하면 Claude가 다음을 한다.
   - 크기와 용량 맞추기, 제자리 교체
   - 코드 연결: 분노 무대와 아이콘을 새로 연결한다.
   - 좌우 반전(`raid/BossFigure.tsx`의 `isLord`) 끄기: 새 그림은 처음부터 왼쪽을 본다.

**설정 메시지**

```text
Before the next images, here is one character we will draw several times. Do not draw yet, reply "OK".
"The Exam Sovereign" is the final boss of this study RPG: the ruler of every exam hall, who appears on exam day.
He must look majestic, powerful and a little intimidating, far grander than any other monster, but never gory or horror.
Fixed design (keep identical in every image):
- Towering armored monarch, broad shoulders, heavy ornate bronze and aged-gold plate armor built from stacked,
  sealed exam booklets; rows of empty answer bubbles engraved as decoration (circles only, no letters or numbers).
- Tall regal helm with a stern visor; calm glowing amber eyes behind it.
- Crown of brass clock hands with small candle flames rising from its points.
- Long flowing royal cape of thick parchment, deep dusty-red lining, fastened by a large red wax seal at the chest.
- Weapon: a giant fountain-pen-nib greatsword.
- A few blank pages and a small golden hourglass float around him like a halo of power.
Palette: bronze, aged gold, parchment cream, deep dusty red, warm amber glow. Muted, never neon.
```

**1. 보스 (평소)**

```text
[boss] Draw the Exam Sovereign, full body. Pose: standing upright, chin raised, looking down at the challenger,
the pen-nib greatsword planted point-down in front of him with both gauntlets resting on the pommel, cape flowing
behind, pages and hourglass floating around him.
Sprite rules: single figure, facing LEFT, side three-quarter view, centered, feet near the bottom edge with about 8% margin,
the figure fills about 85% of the image height, whole body and cape visible, transparent background,
no ground, no shadow, no text. Clear silhouette readable at 96px. Square 1:1.
```

**2. 분노 모습** (1번 그림 첨부)

```text
[boss-enraged] Same Exam Sovereign as the attached image, same pose, size and framing, but enraged:
eyes blazing dusty red, the candle crown flaring high, cracks of red light glowing between the armor plates,
the floating pages torn and swirling, a dusty-red aura around the whole body, slightly darker shading.
Facing LEFT, transparent background, no ground, no shadow, no text. Square 1:1.
```

**3. 레이드 무대**

```text
[boss-arena] The Exam Sovereign's throne hall, an empty grand exam hall turned into a royal court:
tall bronze pillars, long rows of old wooden exam desks fading into the dark sides, a raised stone dais in the far back
with an empty high-backed throne, hanging banners with an hourglass emblem (no letters), a huge round clock window
behind the throne letting in shafts of warm golden light and floating dust. Solemn, grand, warm-dark.
Composition rules: vertical 9:16 full-bleed background for a mobile battle screen, no characters or creatures.
Top 25%: darker and simple. Middle band: a wide, flat, open stone floor where a hero stands on the left and
a very large boss on the right, eye-level side view. Bottom 20%: plain floor continuing, low detail.
Keep the center uncluttered. No text.
```

**4. 분노 무대** (3번 그림 첨부)

```text
[boss-arena-enraged] The same throne hall as the attached image, same layout and camera, but in a storm of the
Sovereign's anger: the clock window glowing dusty red, torn exam pages whirling through the air, the banners
ripped and blown sideways, red embers drifting, deep shadows and a red-amber light. Tense, not horror.
Keep the same composition rules: vertical 9:16, no characters, flat open floor in the middle band, no text.
```

**5. 아이콘** (1번 그림 첨부)

```text
[raid_icon] Icon of the attached Exam Sovereign: head and shoulders only, front three-quarter view, helm, clock-hand
candle crown and glowing amber eyes clearly visible, the red wax seal at the bottom edge.
Bold simple shapes and thick outlines so it reads at 48px. Square 1:1, centered, transparent background, no text.
```

## 5. 플레이어 캐릭터 10명 (Codex에게 맡김)

**2026-12-07 결정**: 시안 10개를 모두 쓴다. 캐릭터 도감에서 캐릭터마다 레벨, HP, 경험치를 따로 키운다
(`docs/GAME_DESIGN.md` "캐릭터 도감"). 그림은 Codex가 그리고, 코드 연결은 Claude가 한다.

**지금 상태**

- **2026-12-07 반영 완료.** 1차(시안 10개)와 2차(10명 × 7단계 + 사망 그림 80장)를 모두 받아
  `assets/art/heroes/<id>/`에 넣었다. 다시 그릴 때만 아래를 쓴다.

**정해 둔 것**

- 모습은 캐릭터마다 **7단계**: Lv.1, 5, 10, 15, 20, 25, 30. 레벨 곡선(`100 × 레벨^1.5`)으로 Lv.30은 하루 400XP
  기준 1년 남짓 걸린다. 그 뒤(35, 40…)는 필요해지면 같은 대화에서 이어 그린다.
- 캐릭터 도감에서 열린 모습은 골라 입을 수 있고, 잠긴 모습은 검은 실루엣으로 보인다.
  그래서 **실루엣만 봐도 단계가 구분**되어야 한다.
- 사망 연출용 `dead.png`도 캐릭터마다 하나씩.
- 캐릭터 id(폴더 이름)는 시안 번호 순서로 고정이다.

| 시안 | id | 이름 |
| --- | --- | --- |
| 01 | `ink_mage` | 잉크 마법사 |
| 02 | `book_knight` | 꼬마 책기사 |
| 03 | `fox_scholar` | 붉은 여우 학자 |
| 04 | `clockwork_doll` | 태엽 인형 |
| 05 | `night_pilgrim` | 밤길 순례자 |
| 06 | `cat_thief` | 고양이탈 도적 |
| 07 | `map_explorer` | 지도 탐험가 |
| 08 | `paper_samurai` | 종이갑옷 무사 |
| 09 | `star_astrologer` | 별빛 점성술사 |
| 10 | `mushroom_druid` | 버섯숲 드루이드 |

**쓰는 순서**

1. (끝남) 1차 메시지로 시안 10개를 받았다.
2. 같은 Codex 대화에 아래 **2차 메시지**를 보낸다. 80장이라 Codex가 한 명씩 나눠 만든다. 중간에 `lineup.png`를 보고
   고칠 점을 말하면 된다.
3. 받는 대로 Claude에게 "inbox 정리해"라고 하면 Claude가 다음을 한다. 일부 캐릭터만 와도 된다.
   - 크기와 용량 맞추기, `assets/art/heroes/<id>/`로 복사
   - 코드: `features/art/heroArt.ts`와 `features/character/looks.ts`의 모습 목록(7단계, 단계 이름), 사망 그림 연결,
     `docs/ART_SPEC.md` 표

**1차 메시지 (Codex에 그대로 붙여 넣기)**

```text
이 저장소는 공부 시간을 채우면 캐릭터가 성장하는 모바일 RPG야. 플레이어 캐릭터 외형을 새로 만들고 싶어.
너는 그림만 만들어. 코드, 문서, assets 폴더는 건드리지 마. 결과는 모두 .art/inbox/ 아래에만 저장해.

[참고할 파일]
- 화풍: apps/mobile/assets/art/monsters/procrastination_turtle.png, apps/mobile/assets/art/scene/library.jpg
- 지금 캐릭터(바꿀 대상, 화풍과 크기 참고만): apps/mobile/assets/art/character/stage-1.png ~ stage-4.png
- 규격: docs/ART_SPEC.md, 공통 스타일: docs/ART_PROMPTS_GPT.md 2장

[공통 화풍, 모든 그림에 적용]
Hand-drawn 2D cartoon illustration, cozy warm fantasy, clean dark-brown outlines, soft cel shading.
Muted, low-saturation earthy palette: bronze, aged gold, ochre, sage green, slate blue, dusty red, warm candlelight.
Theme: a student adventurer whose gear is made of study objects (books, scrolls, quills, ink, clocks, lamps, bookmarks).
Cute but readable silhouette, chibi-ish proportions (head about 1/3 of the height), gentle humor, never scary.
No text, letters, numbers, logos or watermarks. Original design only: do not imitate any existing game, anime or franchise.

[1차: 시안 10개]
서로 확실히 다른 플레이어 캐릭터 10명을 만들어. 체형, 실루엣, 머리 모양, 대표 색, 대표 소품이 겹치지 않게 해.
방향 예시(그대로 안 따라도 됨, 다양성이 목적):
 1 잉크 마법사(큰 모자, 잉크병 지팡이)   2 꼬마 기사(책 방패, 펜촉 창)   3 여우귀 수인 학자(두루마리 꼬리 장식)
 4 시계태엽 인형(등에 태엽 열쇠)        5 등불 든 야간 순례자(긴 망토)  6 고양이 탈을 쓴 견습 도적(책갈피 단검)
 7 거대한 배낭을 멘 탐험가(지도, 나침반) 8 종이 갑옷 무사(접은 종이 투구) 9 별을 읽는 점성술사(망원경, 별지도)
 10 버섯 숲 드루이드(이끼 망토, 압화 노트)
각 시안마다:
- 1536x1024 그림 1장. 왼쪽에 Lv.1 모습(소박한 견습생), 오른쪽에 Lv.30 모습(같은 인물이 전설급으로 성장).
  둘 다 전신, 오른쪽을 바라보는 3/4 측면, 단색 밝은 양피지색 배경.
- 파일: .art/inbox/player-concepts/concept-01.png ~ concept-10.png
다 만들면 10명을 한눈에 보는 .art/inbox/player-concepts/all.png(2x5 격자, Lv.1 모습만)도 만들어.
그리고 .art/inbox/player-concepts/README.md에 번호, 이름(한국어), 한 줄 설명, 성장 방향을 표로 적어.
여기까지 하고 멈춰서 기다려.
```

**2차 메시지 (같은 Codex 대화에 그대로 붙여 넣기)**

```text
시안 10개가 다 마음에 들어서 10명 모두 플레이어 캐릭터로 쓰기로 했어. 캐릭터마다 레벨을 따로 키우고,
5레벨마다 모습이 바뀌어. 이제 10명 각각의 성장 세트를 만들어 줘. 그림만 만들고 코드, 문서, assets는 건드리지 마.

[캐릭터 id, 시안 번호 순서]
01 ink_mage, 02 book_knight, 03 fox_scholar, 04 clockwork_doll, 05 night_pilgrim,
06 cat_thief, 07 map_explorer, 08 paper_samurai, 09 star_astrologer, 10 mushroom_druid

[한 명마다 8장]
| 파일 | 레벨 | 내용 |
| stage-1.png | 1–4   | 시안 왼쪽(Lv.1) 모습 그대로. 소박한 옷, 작은 소품 하나 |
| stage-2.png | 5–9   | 첫 장비. 가방, 망토 같은 것이 생김 |
| stage-3.png | 10–14 | 무기·도구가 제대로 갖춰짐 |
| stage-4.png | 15–19 | 옷이나 갑옷이 화려해짐, 첫 빛 효과 |
| stage-5.png | 20–24 | 실루엣이 커짐(큰 망토·날개·후광 중 하나) |
| stage-6.png | 25–29 | 금빛 장식, 떠다니는 소품 |
| stage-7.png | 30+   | 시안 오른쪽(Lv.30) 모습. 가장 당당한 자세와 큰 빛 효과 |
| dead.png    | 사망  | stage-1 인물이 쓰러져 반투명한 유령이 된 모습. 무섭지 않고 우스꽝스럽게 |
stage-1과 stage-7은 시안과 같은 인물·옷·소품이어야 하고, 2~6은 그 사이를 자연스럽게 잇는다.
단계마다 눈에 띄는 변화가 하나 이상 있어야 하고, 검은 실루엣만 봐도 몇 단계인지 구분되어야 해.
얼굴, 머리, 눈 색, 체형, 대표 색은 8장 모두 같게.

[규격, 80장 모두]
- 512x512 PNG, 투명 배경(가장자리 흰 테두리나 잔여 배경 없이).
- 전신, 오른쪽을 바라보는 3/4 측면(오른쪽에 있는 보스와 싸움). 발끝이 위에서 약 92% 높이, 머리끝이 위에서 약 10%.
  가로 가운데 정렬. 단계가 올라도 이 크기 틀은 유지(빛 효과는 조금 커져도 되지만 캔버스 안에서 잘리지 않게).
- 64px로 줄여도 얼굴과 실루엣이 읽힐 것.
- 글자, 숫자, 로고 없음. 화풍은 1차와 같게.

[저장]
.art/inbox/heroes/<id>/stage-1.png ~ stage-7.png, dead.png
.art/inbox/heroes/<id>/lineup.png  (stage-1~7을 가로로 나란히, 확인용)
.art/inbox/heroes/README.md에 캐릭터마다 단계별 한국어 칭호 7개(4글자 이내, 예: 견습 마법사 → 잉크 현자)를 표로 적어.
앱 화면에 이 칭호가 나와.

[순서]
한 명씩 끝내. 한 명이 끝날 때마다 lineup.png를 보여주고, 내가 고칠 점을 말하지 않으면 다음 캐릭터로 넘어가.
```

**3차: 단계 차이 키우기 (2026-12-07 검토)**

2차 결과를 실루엣(잠긴 모습이 보이는 방식)과 불투명 면적(알파 > 40인 픽셀 수)으로 쟀더니 문제가 세 가지였다.

1. **초반이 거의 같다.** 1→2단계 실루엣 차이가 5~7%뿐인 캐릭터가 6명이다. 태엽 인형은 1~4단계 폭이 모두 0.46으로 같다.
2. **5단계가 정점이고 6·7단계가 작아진다.** 5단계에 큰 망토를 줬다가 6단계에서 뺀 경우가 많다.
3. **마지막이 충분히 크지 않다.** 7단계 면적이 1단계의 1.26~1.37배인 캐릭터가 많고, 셋은 7단계가 5단계보다 작다.

| 캐릭터 | 면적(천 px) 1→7단계 | 다시 그릴 단계 |
| --- | --- | --- |
| ink_mage | 55.8 61.9 57.3 62.1 85.3 66.1 76.4 | 3, 4, 6, 7 |
| book_knight | 58.4 58.7 62.6 66.6 85.8 73.8 75.9 | 2, 3, 6, 7 |
| fox_scholar | 45.9 46.7 49.2 49.7 59.3 53.1 59.5 | 2, 4, 6, 7 |
| clockwork_doll | 58.9 58.8 60.7 59.4 72.0 72.0 83.6 | 2, 3, 4, 6 |
| night_pilgrim | 46.9 48.5 49.3 48.8 71.6 58.5 79.9 | 2, 4, 6 |
| cat_thief | 55.9 56.6 59.7 62.5 68.7 69.4 71.3 | 2, 6, 7 |
| map_explorer | 59.6 62.0 61.8 65.8 70.8 68.1 83.4 | 2, 3, 4, 6 |
| paper_samurai | 46.9 47.5 48.9 43.5 48.1 42.2 59.1 | 2, 3, 4, 5, 6, 7 |
| star_astrologer | 52.6 55.4 55.4 56.6 69.0 67.1 79.0 | 2, 3, 4, 6 |
| mushroom_druid | 55.7 61.8 58.1 62.7 86.8 83.0 82.2 | 3, 6, 7 |

모두 39장이다. stage-1과 dead.png는 그대로 둔다. 받으면 Claude에게 "inbox 정리해"라고 한다.

**3차 메시지 (같은 Codex 대화에 그대로 붙여 넣기)**

```text
성장 세트 80장 고마워. 화풍과 인물 일관성은 아주 좋아. 그런데 실루엣으로 보면 레벨이 올라도 더 멋있어지지 않는
단계가 많아. 앱은 잠긴 모습을 검은 실루엣으로 보여주니까, 실루엣만으로도 "다음 단계가 확실히 더 화려하다"가
보여야 해. 아래 39장만 다시 그려 줘. stage-1.png와 dead.png는 건드리지 마. 코드, 문서, assets도 건드리지 마.

[성장 원칙, 모든 캐릭터 공통]
1. 누적: 다음 단계는 앞 단계의 장비와 장식을 모두 유지하고(더 큰 것으로 바꾸는 건 됨), 새 요소를 하나 이상 더한다.
   앞 단계에 있던 망토, 견갑, 소품을 다음 단계에서 빼거나 작게 하지 않는다.
2. 실루엣이 바뀌는 요소를 더한다: 망토 길이와 폭, 어깨 장식, 머리 장식(투구 깃, 모자 장식, 왕관),
   손에 든 무기·도구의 크기, 등 뒤 장치, 주위를 떠다니는 소품. 옷 무늬나 색만 바꾸는 건 변화로 치지 않는다.
3. 단계별 역할:
   - stage-2 (Lv.5): 첫 장비. 어깨 망토나 가방처럼 실루엣에 보이는 것 하나.
   - stage-3 (Lv.10): 대표 무기·도구가 커지고 몸 밖으로 뻗는다(머리보다 높거나 옆으로 길게).
   - stage-4 (Lv.15): 갑옷·로브 강화. 어깨가 넓어지거나 옷자락이 길어진다. 처음으로 작은 빛.
   - stage-5 (Lv.20): 큰 실루엣 요소 하나(바닥까지 끌리는 망토, 날개 같은 장식, 등 뒤 후광 장치).
   - stage-6 (Lv.25): stage-5를 전부 유지하고, 금빛 장식과 주위를 도는 소품 2~3개, 빛이 더 커진다.
   - stage-7 (Lv.30): stage-6을 전부 유지하고 모든 게 가장 크다. 가장 큰 머리 장식, 가장 큰 빛, 가장 당당한 자세.
4. 수치 기준(알파 > 40인 픽셀 수를 불투명 면적으로 셈):
   - 각 단계 면적은 앞 단계의 1.08배 이상.
   - stage-7 면적은 stage-1의 1.6배 이상.
   - 앞 단계와 실루엣이 겹치지 않는 픽셀이 20% 이상.
   다시 그리지 않는 단계도 이 기준 안에 들어가게 맞춰. 예를 들어 stage-5가 크다면 6과 7은 그보다 커야 해.
5. 규격은 그대로: 512x512 투명 PNG, 오른쪽을 보는 3/4 측면, 발끝은 위에서 92%, 얼굴과 머리끝은 위에서 약 10%.
   머리 장식과 빛 효과만 위에서 4%까지 올라가도 된다. 가로는 캔버스의 85%까지. 캔버스 밖으로 잘리면 안 돼.
   인물의 얼굴, 머리, 눈 색, 체형, 대표 색은 지금과 똑같이.

[다시 그릴 단계와 방향]
ink_mage (3, 4, 6, 7)
- 3: stage-2의 스카프를 유지. 지팡이를 머리보다 높게, 끝의 잉크병을 두 배로. 로브 자락을 무릎 아래까지.
- 4: 황동 걸쇠가 달린 어깨 망토, 모자 챙을 넓히고 황동 띠. 지팡이 주위에 떠다니는 잉크 방울 몇 개.
- 6: stage-5의 큰 망토를 그대로 유지. 망토와 모자에 금테, 주위를 도는 잉크 구슬·깃펜 2~3개.
- 7: stage-6 전부 + 망토가 가장 크게 휘날림, 모자에 금빛 별 장식, 지팡이 끝에 소용돌이치는 큰 잉크 구체와 강한 빛.
book_knight (2, 3, 6, 7)
- 2: 한쪽 어깨에 짧은 푸른 망토, 책 방패를 크게 하고 금속 모서리.
- 3: 펜촉 창을 머리보다 높게, 방패 쪽 어깨에 견갑.
- 6: stage-5의 큰 망토 유지. 양쪽 금빛 견갑, 투구에 깃털 장식, 주위에 떠다니는 책장 몇 장.
- 7: stage-6 전부 + 투구에 날개 모양 장식, 방패는 빛나는 큰 장정본, 망토가 가장 크다.
fox_scholar (2, 4, 6, 7)
- 2: 두루마리가 꽂힌 등 가방, 바람에 날리는 긴 목도리.
- 4: 무릎까지 오는 높은 옷깃의 붉은 외투, 두루마리를 더 크게 펼쳐 든다.
- 6: stage-5 전부 유지 + 꼬리가 두 개, 주위를 감도는 두루마리 리본, 외투에 금빛 자수.
- 7: 꼬리가 세 개, 바닥까지 닿는 외투, 몸 주위를 크게 휘감는 빛나는 두루마리. 가장 크다.
clockwork_doll (2, 3, 4, 6)
- 2: 태엽 열쇠를 1.5배로, 한쪽 어깨에 구리 판과 등에 작은 톱니 상자.
- 3: 시계바늘 모양의 큰 렌치를 몸 밖으로 들고, 앞치마는 가죽 작업 외투로.
- 4: 구리 흉갑과 양 어깨의 톱니 견갑, 열쇠를 더 크게, 관절에서 작은 증기와 빛.
- 6: stage-5 전부 유지 + 등 뒤에서 도는 톱니 후광, 금빛 테두리. stage-5보다 확실히 크게.
night_pilgrim (2, 4, 6)
- 2: 종아리까지 오는 여행 망토, 등불을 건 짧은 지팡이.
- 4: stage-3보다 긴 망토와 별무늬 테두리, 어깨 덧망토, 등불을 크게, 첫 빛.
- 6: stage-5의 바닥까지 끌리는 망토 유지 + 주위를 떠도는 작은 등불 빛 2~3개, 금빛 테두리.
cat_thief (2, 6, 7)
- 2: 펄럭이는 짧은 어깨 망토, 허리에 두 번째 책갈피 단검이 보이게.
- 6: stage-5의 갈라진 망토 유지 + 길게 날리는 붉은·금빛 목도리, 주위를 도는 책갈피 리본, 가면에 금 장식.
- 7: 단검 두 개를 모두 뽑아 넓게 벌린 자세, 망토를 가장 넓게, 몸 주위의 그림자 같은 빛. 가장 크다.
map_explorer (2, 3, 4, 6)
- 2: 배낭 위에 둘둘 만 지도와 밧줄 뭉치, 머리에 탐험용 고글.
- 3: 머리보다 높은 지팡이 겸 망원경, 지도가 위로 삐죽 솟은 더 큰 배낭.
- 4: 주머니가 많은 긴 외투, 빛나는 나침반을 크게, 배낭에 매단 등불.
- 6: stage-5 전부 유지 + 배낭에 깃발, 금빛으로 빛나는 나침반, 주위에 떠다니는 지도 조각.
paper_samurai (2, 3, 4, 5, 6, 7)
- 2: 한쪽 어깨에 접은 종이 견갑, 종이 허리띠.
- 3: 양쪽 견갑, 더 긴 종이 검.
- 4: 접은 종이 흉갑, 투구의 접힌 장식을 하나 높게.
- 5: 엉덩이 쪽으로 넓어지는 종이 갑옷 치마판, 큰 투구 장식, 종이 망토.
- 6: stage-5 전부 유지 + 주위를 나는 종이학 2~3마리, 금박 테두리, 더 큰 검.
- 7: 등 뒤에 날개처럼 접힌 갑판, 가장 큰 투구 장식, 종이 대검. 가장 크다.
star_astrologer (2, 3, 4, 6)
- 2: 등에 별지도 두루마리, 별무늬 짧은 망토.
- 3: 망원경을 길게 내밀어 들고, 머리에 초승달 머리핀.
- 4: 별무늬 긴 보라 외투, 어깨에 작은 초승달 장치(stage-5의 큰 장치로 이어지게).
- 6: stage-5의 초승달 장치 유지 + 주위를 도는 작은 별과 행성, 금빛 테두리.
mushroom_druid (3, 6, 7)
- 3: stage-2 전부 유지 + 큰 고사리 지팡이, 어깨에 작은 버섯들, 식물 노트를 크게.
- 6: stage-5의 큰 이끼 망토 유지 + 떠다니는 빛나는 포자, 금빛 점박이의 더 큰 버섯 모자.
- 7: stage-6 전부 + 작은 버섯들이 왕관처럼 돋은 가장 큰 모자, 빛나는 펼친 식물 도감, 넓게 펼친 고사리 망토. 가장 크다.

[저장과 확인]
- 지금 파일을 먼저 .art/inbox/heroes/_v1/<id>/에 복사해 두고, 새 그림은 원래 자리(.art/inbox/heroes/<id>/stage-N.png)에 덮어써.
- 캐릭터마다 lineup.png를 다시 만들어. 컬러 줄 아래에 실루엣 줄도 넣어.
- 끝나면 캐릭터별 stage-1~7 면적과 앞 단계 대비 비율, 실루엣 차이(%)를 표로 .art/inbox/heroes/README.md 아래에 적고,
  위 4번 기준을 못 맞춘 칸이 있으면 그 칸을 다시 그린 뒤 알려줘.
- 한 캐릭터가 끝날 때마다 lineup.png를 보여주고, 내가 말하지 않으면 다음 캐릭터로 넘어가.
```

**4차: 남은 단계 맞추기 (2026-12-07 검토)**

3차로 39장을 받아 앱에 넣었다. 다시 그린 단계는 확실히 좋아졌는데, 두 가지가 남았다.

- **키가 작아짐:** 다시 그린 24장은 넓은 소품을 캔버스에 넣으려고 인물 전체를 줄여, 머리끝이 위에서 12~15%였다.
  앱에 넣을 때 Claude가 발 위치를 고정한 채 1~7% 키워 10%에 맞췄다. 앞으로는 처음부터 맞춰 그리게 한다.
- **그대로 둔 단계가 처짐:** 앞뒤가 커지면서, 손대지 않은 단계가 앞 단계보다 작거나 거의 같다. 아래 14장이다(2026-12-07 4차로 반영 완료).

| 캐릭터 | 다시 그릴 단계 | 문제 |
| --- | --- | --- |
| book_knight | 4 | 새 3단계보다 망토가 작고 좁다 |
| fox_scholar | 3 | 2단계와 거의 같다 |
| clockwork_doll | 5, 7 | 5가 새 4보다 작고, 7이 새 6보다 작다 |
| night_pilgrim | 3 | 2단계와 거의 같다 |
| cat_thief | 3, 4, 5 | 세 단계가 서로 거의 같다 |
| map_explorer | 5, 7 | 5가 새 4보다 작고, 7이 새 6과 비슷하다 |
| star_astrologer | 5, 6, 7 | 5가 새 4보다 작고, 7이 가장 화려하지 않다 |
| mushroom_druid | 4 | 새 3단계보다 작다 |

**4차 메시지 (같은 Codex 대화에 그대로 붙여 넣기)**

```text
3차 고마워. 다시 그린 단계는 아주 좋아졌어. 이제 남은 14장만 맞추면 돼. 앞뒤 단계가 커지면서 손대지 않은
단계가 앞 단계보다 작거나 거의 같아졌어. 3차와 같은 성장 원칙(누적, 실루엣 변화, 면적 1.08배 이상, 실루엣 차이 20% 이상,
stage-7이 가장 크고 화려함)으로 아래만 다시 그려 줘. 나머지 파일, 코드, 문서, assets는 건드리지 마.

[중요: 키를 줄이지 마]
3차 그림 중 24장은 넓은 소품을 넣으려고 인물 전체를 줄여서 머리끝이 위에서 12~15%였어. 그러면 레벨이 올랐는데
캐릭터가 작아 보여. 인물의 얼굴과 머리끝은 반드시 위에서 10%, 발끝은 92%로 그리고, 소품이 캔버스를 넘으면
인물을 줄이지 말고 소품의 각도나 길이를 바꿔. 머리 장식과 빛만 위에서 4%까지 올라가도 돼.
앱에 들어간 지금 그림은 apps/mobile/assets/art/heroes/<id>/stage-N.png에 있어(머리끝 10%로 맞춘 판).
앞뒤 단계를 비교할 때는 이 파일을 기준으로 해.

[다시 그릴 단계]
book_knight
- 4: 새 stage-3의 망토와 견갑을 모두 유지하고 더 크게. 흉갑을 더하고 망토는 종아리까지, 펜촉 창 끝에 첫 빛.
fox_scholar
- 3: stage-2의 목도리와 가방 유지 + 머리보다 높이 펼쳐 든 큰 두루마리, 외투 자락을 무릎까지.
clockwork_doll
- 5: 새 stage-4의 렌치, 흉갑, 견갑을 모두 유지 + 등 뒤에 크게 펼쳐진 톱니바퀴 장치, 열쇠를 가장 크게.
- 7: stage-6 전부 유지 + 머리 위 톱니 왕관, 등 뒤 톱니 후광을 가장 크게, 강한 금빛. 가장 크고 화려하게.
night_pilgrim
- 3: stage-2의 망토와 지팡이 유지 + 지팡이를 머리보다 높게, 등불을 크게, 어깨 덧망토.
cat_thief
- 3: stage-2의 어깨 망토 유지 + 단검을 길게 뽑아 앞으로 내민 자세, 망토 자락이 더 길게.
- 4: stage-3 전부 + 두 번째 단검을 다른 손에, 망토 끝이 두 갈래로 갈라지기 시작, 첫 빛.
- 5: stage-4 전부 + 바닥 가까이 끌리는 두 갈래 망토, 붉은 목도리가 길게 날림.
map_explorer
- 5: 새 stage-4의 지팡이 망원경, 외투, 등불 배낭을 모두 유지 + 지도 두루마리가 높이 쌓인 큰 배낭, 망토.
- 7: 새 stage-6 전부 유지 + 가장 큰 배낭과 깃발, 몸 주위를 도는 지도 조각과 빛나는 금 나침반. 가장 크게.
star_astrologer
- 5: 새 stage-4의 긴 망원경과 별무늬 외투 유지 + 어깨 위로 크게 솟은 초승달 관측 장치.
- 6: stage-5 전부 + 주위를 도는 작은 별과 행성, 금빛 테두리.
- 7: stage-6 전부 + 가장 큰 초승달 장치와 별자리 빛 고리, 가장 긴 망원경. 가장 크고 화려하게.
mushroom_druid
- 4: 새 stage-3의 고사리 지팡이와 어깨 버섯 유지 + 이끼 망토를 무릎까지, 버섯 모자를 크게, 노트에 첫 빛.

[저장과 확인]
- 지금 파일을 .art/inbox/heroes/_v2/<id>/에 복사해 두고, 새 그림은 .art/inbox/heroes/<id>/stage-N.png에 덮어써.
- README.md의 면적·비율·실루엣 차이 표를 apps/mobile/assets/art/heroes의 앱 그림 기준으로 다시 계산해서 고쳐.
  이번 14장을 넣은 뒤 기준 미달 칸이 없어야 해. 머리끝 위치(위에서 몇 %)도 표에 한 줄 더해.
- 캐릭터마다 lineup.png(컬러 줄과 실루엣 줄)를 다시 만들어.
```

**고친 그림 다시 받기**: 같은 Codex 대화에서 `cat_thief stage-4가 stage-3과 너무 비슷해, 망토를 더 크게` 처럼 그 파일만 다시 요청한다.

## 6. 받은 그림 확인

- [ ] 글자, 숫자, 로고가 없다
- [ ] 배경은 세로이고, 위쪽과 양옆이 단순하며, 가운데에 평평한 바닥이 있다
- [ ] 보스는 왼쪽을 보고 전신이 다 보이며, 발이 아래쪽 가장자리 근처에 있다
- [ ] 색이 쨍하지 않고 브론즈·황토·세이지 계열이다
- [ ] 파일 이름이 표와 같고 `.art/inbox/`에 들어 있다
