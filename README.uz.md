# Human Atlas · Inson anatomiyasi atlasi

**[Atlasni brauzerda ochish](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz)** · [English README](README.md) · [Suratli sayohat (inglizcha)](docs/tour/README.md)

[![Boshlangʻich sahifa: butun tana, anatomiya daraxti, organlar, skanerlar va harakat yozuvlari](docs/tour/start-page.png)](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz)

Human Atlas inson tanasini butun gavdadan bitta atomgacha koʻrsatadi: 3D tana va organlar, haqiqiy KT va MRT, yozib olingan harakatlar, toʻqima, hujayra va molekulalar. Har bir model yonida manbasi va muallifi yozilgan. Dastur ingliz va oʻzbek tillarida ishlaydi.

> **Bepul, tijorat uchun ham.** Darsda, oʻyinda, tadqiqotda va mahsulotda ishlating. Faqat [Human Atlas nomini](#litsenziya-va-manba) va model mualliflarini koʻrsating. Atlasni hali anatom yoki shifokor tekshirmagan. U tibbiy vosita emas. Tashxis, davolash yoki operatsiya rejalash uchun ishlatmang. Har bir model bitta odam yoki bitta chizma, umuman “inson tanasi” emas.

## Shu yerdan boshlang

1. **Sinab koʻring.** [Haqiqiy miyani kesib koʻring](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/scan/brain-ladaf-2021-17), [yurak urishini kuzating](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/organ/beat?play=1) yoki [buyrakdan bitta atomgacha boring](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/learn/kidney).
2. **Oʻzingiznikini yarating.** Bitta buyruq papkangizda oʻyin, mashq simulyatsiyasi yoki 3D sahifa ochadi. Buni AI agentga ham topshirsa boʻladi.
3. **Hissa qoʻshing.** Xatoni ayting, tarjimani toʻgʻrilang, ochiq maʼlumot qoʻshing yoki telefoningizda sinab koʻring. Anatom va shifokorlarning fikri ayniqsa kerak.

## Har bir organga bitta sahifa

[Yurak](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/explore/heart), [oʻpka](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/explore/lung), [umurtqa pogʻonasi](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/explore/spine), [ichki quloq](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/explore/ear), [koʻz](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/explore/eye) va [mushak](https://bokhodir3263-droid.github.io/Human_Atlas/?lang=uz#/explore/muscle). Har bir sahifada bir xil besh qism bor: koʻrish, kesish, harakat, yaqinlashish va mashq. Istalgan koʻrinishni dars havolasiga qoʻshish yoki boshqa saytga joylash mumkin.

## Oʻz loyihangizda ishlatish

Node.js 18 yoki yangirogʻi kerak, boshqa hech narsa oʻrnatilmaydi.

```sh
git clone https://github.com/bokhodir3263-droid/Human_Atlas.git
cd Human_Atlas
node plugins/human-atlas/cli.mjs create game --out ~/my-game              # organlarni qovurgʻalar ichiga joylash oʻyini
node plugins/human-atlas/cli.mjs create procedure --out ~/my-simulation   # haqiqiy KTda ignani yoʻnaltirish mashqi
node plugins/human-atlas/cli.mjs create viewer organ:gait --out ~/my-page # istalgan model yoki harakat sahifasi
node plugins/human-atlas/cli.mjs export organ:sio-liver --out ./liver     # bitta organ, mualliflari bilan
```

2 700 ta ochiq 3D sirt (GLB, STL, OBJ), belgilangan ikkita skaner (NRRD) va sakkizta yozib olingan harakatni olishingiz mumkin. Toʻqimaning qattiqligi, kuchlar va jarrohlik qoidalari hali yoʻq. [AI agentlar uchun qoʻllanma](docs/agents.md) ingliz tilida.

## Kompyuterda ochish

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Keyin brauzerda `http://localhost:8000/?lang=uz` manzilini oching. Internet kerak emas.

## Tarjimaga yordam

Oʻzbekcha matnlar [app/lang/uz.txt](app/lang/uz.txt) faylida, har bir qatorda `inglizcha => oʻzbekcha`. Tarjimani anatomiyani biladigan mutaxassis hali koʻrib chiqmagan. Xato topsangiz, qatorni toʻgʻrilab pull request yuboring yoki [issue oching](https://github.com/bokhodir3263-droid/Human_Atlas/issues/new/choose). Kichik tuzilmalar nomi, maqolalar va manba yozuvlari asl tilida qoladi. Batafsil: [CONTRIBUTING.md](CONTRIBUTING.md).

## Litsenziya va manba

Yaratgan narsangizni ishlating, oʻzgartiring va soting. Evaziga Human Atlas nomini odamlar koʻradigan joyga yozing: “loyiha haqida” sahifasi, titrlar yoki video tavsifi.

```text
Made with Human Atlas, https://github.com/bokhodir3263-droid/Human_Atlas
```

Soʻng ishlatgan modelingiz mualliflarini ham yozing. Eksport va tayyor loyihalarda bular `CREDITS.md` faylida bor. Kod Apache 2.0, hujjatlar CC BY 4.0, modellar esa oʻz manbasining ochiq litsenziyasida. Toʻliq jadval [README.md](README.md#license-and-credit) faylida.

**Iltimos, zarar yetkazmang.** Atlasdan odamlarga ozor berish, aldash yoki tibbiy yordam oʻrnida foydalanmang.
