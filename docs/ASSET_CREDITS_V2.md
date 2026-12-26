# 《白房子》V2.0 资产清单与开源许可说明

## 3D 模型（`public/models/`）
- `professor.glb`：基于 MakeHuman / CharacterCreator（CC0 1.0 Public Domain）53 骨骼写实人形、服装与发饰进行恐怖解剖变形、自定义下巴变形体、尸斑/血眼/勒痕 PBR 纹理重绘及骨骼动画合包自制。
- `grandfather-clock.glb`、`butsudan-cabinet.glb`、`wooden-lantern.glb`、`rocking-chair.glb`、`picture-frame.glb`、`rubber-boots.glb`：源自 Poly Haven（CC0 1.0 Public Domain）1K 实景激光扫描模型自包含重打包。

## 实景 PBR 材质（`public/textures/`）
- `tatami-mat*`、`decrepit-wall*`、`showa-floor*`、`kitchen-tile*`、`concrete-wall*`、`yard-mud*`：源自 Poly Haven（CC0 1.0 Public Domain）1K 实景 PBR 材质并经日式阴森暗调校准。
- `wainscot-wood*`：Nano Banana 生成昭和深色杉木腰壁并烘焙法线与粗糙度贴图。
- `shoji-torn*`、`fusuma-door*`、`showa-calendar.jpg`、`kakejiku-scroll.jpg`、`flashlight-cookie.jpg`、`grime-decal.png`、`handprint-decal.png`、`newspaper-wall-rough.jpg`、`talisman-door-rough.jpg`：本项目自制昭和日式文化纹理、手电筒光学投影与贴花资产。

## 情感配音与声学拟音（`public/audio/`）
- 10 条角色与怨灵中文配音（`vo-*.mp3`）：由主人自有 Azure Speech Services（Tokyo `japaneast`）次世代 `MAI-Voice-2.1` 与 `DragonHDFlash` 情感/真气声模型合成，并经老木屋卷积混响与老式手机声学处理。
- 5 条环境与物理拟音（`amb-night-rain.mp3`、`sfx-*.mp3`）：由 Python/SciPy 物理声学建模与木屋卷积混响合成。
