import type { Section } from "./parts";
import { bidSection } from "./sections/bid";
import { clockSection } from "./sections/clock";
import { correctionsSection } from "./sections/corrections";
import { directSaleSection } from "./sections/direct-sale";
import { headerSection } from "./sections/header";
import { offerSection } from "./sections/offer";
import { organizerSection } from "./sections/organizer";
import { lastPlayerSection, soldSection } from "./sections/outcome";
import { playerSection } from "./sections/player";
import { playersSection } from "./sections/players";
import { streamSection } from "./sections/stream";
import {
  detailsSection,
  noticesSection,
  rejectedSection,
  shortcutsSection,
} from "./sections/support";
import { teamsSection } from "./sections/teams";
import { tiersSection } from "./sections/tiers";
import { yourTeamSection } from "./sections/your-team";

export const SECTIONS: Section[] = [
  headerSection,
  playerSection,
  clockSection,
  bidSection,
  yourTeamSection,
  streamSection,
  teamsSection,
  playersSection,
  soldSection,
  noticesSection,
  detailsSection,
  rejectedSection,
  offerSection,
  organizerSection,
  tiersSection,
  lastPlayerSection,
  correctionsSection,
  directSaleSection,
  shortcutsSection,
];

export const letterFor = (index: number) => String.fromCharCode(65 + index);
