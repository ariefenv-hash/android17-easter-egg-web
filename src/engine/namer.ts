// AOSP-faithful port of Namer.kt; string tables are Android-17-port data.
import {
  ACTIVITIES,
  ANY_DESCRIPTORS,
  ATMO_DESCRIPTORS,
  ATMO_GENERIC_PLURALS,
  CONSTELLATIONS,
  CONSTELLATIONS_RARE,
  FAUNA_GENERIC_PLURALS,
  FLORA_GENERIC_PLURALS,
  LIFE_DESCRIPTORS,
  PLANET_DESCRIPTORS,
  PLANET_TYPES,
  STAR_SUFFIXES,
  STAR_SUFFIXES_RARE,
} from '../data/landroidStrings';
import { Bag, RandomTable, SeededRandom } from './math';

const SUFFIX_PROB = 0.75;
const LETTER_PROB = 0.3;
const NUMBER_PROB = 0.3;
const RARE_PROB = 0.05;

export interface PlanetLike {
  description: string;
  atmosphere: string;
  flora: string;
  fauna: string;
}

export class Namer {
  private planetDescriptors = new Bag(PLANET_DESCRIPTORS);
  private lifeDescriptors = new Bag(LIFE_DESCRIPTORS);
  private anyDescriptors = new Bag(ANY_DESCRIPTORS);
  private atmoDescriptors = new Bag(ATMO_DESCRIPTORS);
  private planetTypes = new Bag(PLANET_TYPES);
  private constellations = new Bag(CONSTELLATIONS);
  private constellationsRare = new Bag(CONSTELLATIONS_RARE);
  private suffixes = new Bag(STAR_SUFFIXES);
  private suffixesRare = new Bag(STAR_SUFFIXES_RARE);

  private planetTable = new RandomTable(
    [0.75, this.planetDescriptors],
    [0.25, this.anyDescriptors]
  );
  private lifeTable = new RandomTable(
    [0.75, this.lifeDescriptors],
    [0.25, this.anyDescriptors]
  );
  private constellationsTable = new RandomTable(
    [RARE_PROB, this.constellationsRare],
    [1 - RARE_PROB, this.constellations]
  );
  private suffixesTable = new RandomTable(
    [RARE_PROB, this.suffixesRare],
    [1 - RARE_PROB, this.suffixes]
  );
  private atmoTable = new RandomTable(
    [0.75, this.atmoDescriptors],
    [0.25, this.anyDescriptors]
  );
  private delimiterTable = new RandomTable(
    [15, ' '],
    [3, '-'],
    [1, '_'],
    [1, '/'],
    [1, '.'],
    [1, '*'],
    [1, '^'],
    [1, '#'],
    [0.1, '(^*!%@##!!']
  );

  private activities = new Bag(ACTIVITIES);
  private floraGenericPlurals = new Bag(FLORA_GENERIC_PLURALS);
  private faunaGenericPlurals = new Bag(FAUNA_GENERIC_PLURALS);
  private atmoGenericPlurals = new Bag(ATMO_GENERIC_PLURALS);

  public describePlanet(rng: SeededRandom): string {
    return `${this.planetTable.roll(rng).pull(rng)} ${this.planetTypes.pull(rng)}`;
  }

  public describeLife(rng: SeededRandom): string {
    return this.lifeTable.roll(rng).pull(rng);
  }

  public describeAtmo(rng: SeededRandom): string {
    return this.atmoTable.roll(rng).pull(rng);
  }

  public nameSystem(rng: SeededRandom): string {
    let parts = this.constellationsTable.roll(rng).pull(rng);
    if (rng.nextFloat() <= SUFFIX_PROB) {
      parts += this.delimiterTable.roll(rng);
      parts += this.suffixesTable.roll(rng).pull(rng);
      if (rng.nextFloat() <= RARE_PROB) {
        parts += ' ' + this.suffixesRare.pull(rng);
      }
    }
    if (rng.nextFloat() <= LETTER_PROB) {
      parts += this.delimiterTable.roll(rng);
      parts += String.fromCharCode(65 + rng.nextInt(0, 26));
      if (rng.nextFloat() <= RARE_PROB) {
        parts += this.delimiterTable.roll(rng);
      }
    }
    if (rng.nextFloat() <= NUMBER_PROB) {
      parts += this.delimiterTable.roll(rng);
      parts += String(rng.nextInt(2, 5039));
    }
    return parts;
  }

  public describeActivity(rng: SeededRandom, target: PlanetLike | null): string {
    return this.activities.pull(rng).replace(/\{(flora|fauna|planet|atmo)\}/g, (_, key) => {
      switch (key) {
        case 'flora':
          return `${target?.flora ?? 'SOME'} ${this.floraGenericPlurals.pull(rng)}`;
        case 'fauna':
          return `${target?.fauna ?? 'SOME'} ${this.faunaGenericPlurals.pull(rng)}`;
        case 'atmo':
          return `${target?.atmosphere ?? 'SOME'} ${this.atmoGenericPlurals.pull(rng)}`;
        case 'planet':
          return target?.description ?? 'SOME BODY';
        default:
          return key;
      }
    });
  }
}
