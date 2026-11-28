import alder from './assets/sp_alder.webp';
import aster from './assets/sp_aster.webp';
import bamboo from './assets/sp_bamboo.webp';
import birch from './assets/sp_birch.webp';
import bluestem from './assets/sp_bluestem.webp';
import cedar from './assets/sp_cedar.webp';
import clover from './assets/sp_clover.webp';
import fescue from './assets/sp_fescue.webp';
import fireweed from './assets/sp_fireweed.webp';
import foxglove from './assets/sp_foxglove.webp';
import lichen from './assets/sp_lichen.webp';
import lupin from './assets/sp_lupin.webp';
import moss from './assets/sp_moss.webp';
import oak from './assets/sp_oak.webp';
import orchid from './assets/sp_orchid.webp';
import pine from './assets/sp_pine.webp';
import poppy from './assets/sp_poppy.webp';
import redwood from './assets/sp_redwood.webp';
import reed from './assets/sp_reed.webp';
import rye from './assets/sp_rye.webp';
import sedge from './assets/sp_sedge.webp';
import sunflower from './assets/sp_sunflower.webp';
import willow from './assets/sp_willow.webp';
import yarrow from './assets/sp_yarrow.webp';

export interface SpeciesDef {
  id: string;
  name: string;
  shelf: 'Pioneers' | 'Grasses' | 'Trees' | 'Flowers';
  /** One line for the card. */
  note: string;
  /** Screen-print seed-packet card (Higgsfield), WebP. */
  art: string;
}

const s = (
  id: string,
  name: string,
  shelf: SpeciesDef['shelf'],
  note: string,
  art: string,
): SpeciesDef => ({
  id,
  name,
  shelf,
  note,
  art,
});

/** §4.4: 24 species in discovery order, four shelves of six. */
export const SPECIES: SpeciesDef[] = [
  s('lichen', 'Lichen', 'Pioneers', 'First on bare rock. Makes soil from stone.', lichen),
  s('moss', 'Moss', 'Pioneers', 'Holds water where nothing else can.', moss),
  s('clover', 'Clover', 'Pioneers', 'Feeds the ground it grows in.', clover),
  s('fireweed', 'Fireweed', 'Pioneers', 'Blooms where things burned.', fireweed),
  s('lupin', 'Lupin', 'Pioneers', 'Turns gravel into a meadow.', lupin),
  s('alder', 'Alder', 'Pioneers', 'The first tree back.', alder),
  s('fescue', 'Fescue', 'Grasses', 'Fine, tough, everywhere.', fescue),
  s('rye', 'Rye', 'Grasses', 'Bread, eventually.', rye),
  s('sedge', 'Sedge', 'Grasses', 'Edges have triangles.', sedge),
  s('bluestem', 'Bluestem', 'Grasses', 'Roots twice as deep as it is tall.', bluestem),
  s('reed', 'Reed', 'Grasses', 'Cleans the water it stands in.', reed),
  s('bamboo', 'Bamboo', 'Grasses', 'A grass that forgot to stop.', bamboo),
  s('birch', 'Birch', 'Trees', 'White bark in a grey world.', birch),
  s('willow', 'Willow', 'Trees', 'Grows back from any piece of itself.', willow),
  s('pine', 'Pine', 'Trees', 'Keeps its green through winter.', pine),
  s('oak', 'Oak', 'Trees', 'A home for a thousand others.', oak),
  s('cedar', 'Cedar', 'Trees', 'Smells like a promise kept.', cedar),
  s('redwood', 'Redwood', 'Trees', 'Plan for the next two thousand years.', redwood),
  s('poppy', 'Poppy', 'Flowers', 'For remembering.', poppy),
  s('aster', 'Aster', 'Flowers', 'The last colour of autumn.', aster),
  s('yarrow', 'Yarrow', 'Flowers', 'For wounds, they used to say.', yarrow),
  s('foxglove', 'Foxglove', 'Flowers', 'Beautiful. Do not eat it.', foxglove),
  s('sunflower', 'Sunflower', 'Flowers', 'Follows the light all day.', sunflower),
  s('orchid', 'Orchid', 'Flowers', 'Patient beyond reason.', orchid),
];
