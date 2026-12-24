/** Every chapter's mind map and 25 questions, by chapter id (see ../chapters.ts). */
import type { ChapterContent } from '../chapter-kit';
import { XI01 } from './xi01';
import { XI02 } from './xi02';
import { XI03 } from './xi03';
import { XI04 } from './xi04';
import { XI05 } from './xi05';
import { XI06 } from './xi06';
import { XI07 } from './xi07';
import { XI08 } from './xi08';
import { XI09 } from './xi09';
import { XI10 } from './xi10';
import { XII01 } from './xii01';
import { XII02 } from './xii02';
import { XII03 } from './xii03';
import { XII04 } from './xii04';
import { XII05 } from './xii05';
import { XII06 } from './xii06';
import { XII07 } from './xii07';
import { XII08 } from './xii08';
import { XII09 } from './xii09';
import { XII10 } from './xii10';
import { XII11 } from './xii11';
import { XII12 } from './xii12';
import { XII13 } from './xii13';

const ALL: Readonly<Record<string, ChapterContent | undefined>> = {
  xi01: XI01,
  xi02: XI02,
  xi03: XI03,
  xi04: XI04,
  xi05: XI05,
  xi06: XI06,
  xi07: XI07,
  xi08: XI08,
  xi09: XI09,
  xi10: XI10,
  xii01: XII01,
  xii02: XII02,
  xii03: XII03,
  xii04: XII04,
  xii05: XII05,
  xii06: XII06,
  xii07: XII07,
  xii08: XII08,
  xii09: XII09,
  xii10: XII10,
  xii11: XII11,
  xii12: XII12,
  xii13: XII13,
};
export const CHAPTER_BANK: Readonly<Record<string, ChapterContent>> = Object.fromEntries(Object.entries(ALL).filter((e): e is [string, ChapterContent] => !!e[1]));
