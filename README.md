# Lunar New Year fortune sticks

Your birthday, one wish, and a straight answer from the year's animal. Right now that's the Fire Goat, whose year starts February 6, 2027.

**[Pull your forecast](https://ciphemonjy.github.io/fire-goat-2027/)**

Type a birthday and a wish, then shake your phone like a cup of fortune sticks until one pops out, or tap the cup. Your card slides out of a red envelope.

The card reads like a temple slip: your year, a word on love, money, work and more, and an answer to your wish.

## How a stick is read

The cup holds sixty sticks, one for each stem and animal pair in the Chinese calendar, as in many temples. Which one pops out is luck. What it says follows BaZi:

- **Your birth day** gives your Day Master, one of ten, and your day animal.
- **Your birth month** says whether that Day Master is strong or weak. Strong ones do well with work to do, weak ones with help.
- **The stick's element** is read against your Day Master, and **its animal** against the year's animal and your day animal.

Those add up to yes, maybe or not yet, and the card gives the reason. This is a simple version of a deep subject. It leaves out the hour and year of birth.

- **It's for fun.** It doesn't predict anything about your health, money or future.
- **It stays on your phone.** The page makes no network calls. Recent pulls are kept on that phone, without the birth year, until you delete them.
- **Save Clip** films a ten-second video of the shake and the card, right on the phone.
- **No AI at runtime.** Every line is already in the page. Luck picks the stick and BaZi reads it.
- **English, 繁體中文 and 简体中文.** It starts in your phone's language and remembers if you switch.
- **Serious wishes aren't a joke.** A wish about illness, loss or harm always gets a kind line, never a random one.
- **No birth time needed.** The day turns at midnight here. Some schools turn it at 11 PM, so a late-night birth may differ, and so may a birth on the day the month turns.

## A new year every year

The page follows the phone's calendar. On December 1 it turns to the coming year by itself: the number, the animal and its gold foil picture, the element, and how every stick reads. All twelve animals are in the page already, so nothing needs an update. 2028 is the Earth Monkey.

The yearly lines come from how the year's stem meets your Day Master (the ten gods, 十神). 2027 has a set of its own.

## Change the jokes

They are in `data/`: `en.json` and the two tables for English, and one file for each Chinese version. Then:

```
npm install
npm run build
npm test
```

Checked against [lunar-javascript](https://github.com/6tail/lunar-javascript) (MIT). Fonts: Zen Kaku Gothic New (SIL OFL). Code: MIT.

The gold animals are original art, drawn with the Z-Image-Turbo image model.

Made by [CiphemonJY](https://github.com/CiphemonJY).
