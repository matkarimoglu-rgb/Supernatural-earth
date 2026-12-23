import { useEffect, useRef, useState } from 'react'
import MapView from './MapView'
import Icon from './icons'
import Sky from './sky'
import AirPanel from './AirPanel'
import TravelerPanel from './TravelerPanel'
import StreetPanel, { CamIcon } from './StreetPanel'
import EventsPanel from './EventsPanel'
import NewsPanel from './NewsPanel'
import SoonPanel from './SoonPanel'
import LivePanel from './LivePanel'
import CommandPanel from './CommandPanel'
import DossierPage from './DossierPage'
import FlightCard from './flight'
import SettingsPanel from './SettingsPanel'
import Header from './Header'
import ControlWin from './ControlWin'
import InfoSearch from './InfoSearch'
import HistPanel from './HistPanel'
import SourceList from './SourceList'
import PeriodBar from './PeriodBar'
import Collapsible from './Collapsible'
import NavPanel from './NavPanel'
import { usePersist } from './persist'
import { loadPeriod } from './periodData'
import { exportData } from './exporter'
import { Place } from './lib'
import { t, useLang } from './i18n'
import { tx } from './lang'
import { LAYERS, describe, Sel, Bounds, FC } from './sources'
import { useDataLoader } from './useDataLoader'
import { choosePointFn, searchFn } from './geoSearch'

const NAV = [
  'COMMAND CENTER', 'AIR TRAFFIC', 'MARITIME', 'LAND TRANSPORT', 'WEATHER', 'STREET CAMS',
  'NATURAL EVENTS', 'WORLD EVENTS', 'TIME MACHINE', 'NAVIGATOR', 'DOSSIER', 'PEOPLE SEARCH', 'DATA VAULT', 'SETTINGS',
]

function navLabel(id: string): string {
  if (id === 'PEOPLE SEARCH') return tx('ПОИСК ЛЮДЕЙ', 'PEOPLE SEARCH')
  return t(id)
}

const SOON = ['DATA VAULT']
const PERIOD_IDS = ['quakes', 'events']

const QUAKE_KINDS = [{ k: 'quakes', t: 'EQ' }, { k: 'tsunami', t: 'TSUNAMI' }]
const EONET_KINDS: { k: string; t: string; cats: string[] }[] = [
  { k: 'Wildfires', t: 'FIRES', cats: ['Wildfires'] },
  { k: 'Volcanoes', t: 'VOLC', cats: ['Volcanoes'] },
  { k: 'Floods',
