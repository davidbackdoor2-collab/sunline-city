#!/bin/bash
# usage: build.sh [local]  -> local uses ./three.min.js for offline testing
cd "$(dirname "$0")"
SRC="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
OUT=sunline-city.html
if [ "$1" = "local" ]; then SRC="three.min.js"; OUT=test.html; fi
{
  if [ "$1" = "local" ]; then echo '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'; fi
  cat shell.html
  echo "<script src=\"$SRC\"></script>"
  for f in shaders/CopyShader shaders/LuminosityHighPassShader postprocessing/EffectComposer postprocessing/UnrealBloomPass; do
    if [ "$1" = "local" ]; then echo "<script src=\"../vendor/$(basename $f).js\"></script>"; else echo "<script src=\"https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/$f.js\"></script>"; fi
  done
  echo "<script>"
  echo "(() => {"
  cat js0-sounds.js js1-core-world.js js1a-buildings.js js1b-gfx.js js1c-world2.js js1d-weather.js js2a-carbody.js js2-entities.js js2b-vehicles2.js js2c-vehicles3.js js2f-trucks.js js2g-gear.js js2h-crafts.js js2d-ragdoll.js js2e-people.js js3-ai.js js3b-police.js js3c-life.js js4-player.js js4b-arsenal.js js4c-lamps.js js4d-parkour.js js4e-guns.js js5-missions.js js5b-missions2.js js5c-sound.js js6-main.js js6b-settings.js js6c-intro.js js6d-bigmap.js js7-online.js js7b-relay.js
  if [ "$1" = "local" ]; then echo "window.__sc = { BM, GEAR, gearGeo, gearShow, GEARMAT, explodeVehicle, PEOPLE, setW: (m, id) => setCharWeapon(m, id), animChar: (c, dt) => animChar(c, dt), setRider: v => setRider(v), setFlames: (m,h) => setFlames(m,h,1), driveFlames: vehicleFlames, syncOne: v => syncVehicle(v, 0), bmZoomAt, paintBigMap, drawBigMap, mk, keys, colliders, makeRelayRoom, cleanName, settings_: () => settings, INTRO, stepIntro, startIntro, finishIntro, enterPlay, INTRO_SPOT, player, vehicles, peds, police, MS, GAME, world, startMission, STORY, enterVehicle, exitVehicle, spawnVehicle, stats, taxi, camera, cam, addHeat, respawnAt, LOC, pickups, keys, pressed, nearestVehicle, P, CITY, PIERZ, heightAt, togglePause, stepGame, renderer, scene, crime, failMission, missionVehicle, mk, mouse, WEAPONS, giveWeapon, selectWeapon, settings, applySettings, saveSettings, grenades, hero, touch, floorAt, parkSpots, VT, ejectRider, lampList, LAMP, breakLamp, retryMission, retryOpen, blast, ladders, pkProbe, MARINA, CITYZ, NZ, TOKENS, TOKEN_EXTRA, startLadder, clearAt, GFX, applyGraphics, renderFrame, WEATHER, setWeather, treeList, TREES, GUNSHOPS, JEWEL, BASE, CAUSE, FENCE, inBase, smashCase, breakTree, shells, fireCannon, spawnHeli, heliDamage, tryRoadblock, spawnUnitCar, knowsWhere, updateBase, GUARD_POSTS, dentVehicle, openShop, closeShop, SHOP, renderTitle, setOnline, gfxFrame, wheel, openWheel, closeWheel, selectSlot, WID, fireRocket, clearHeat, vehicleDamage, JEWEL, cleanupMission, vigil, CONTACTS, TGT, renderJobs, roofPad, LIFE, spawnPed, hurtPed, knockDown, useWeapon, SHORE, scare, curWeapon, startEvent, pedSay, randomLook, pickArch, charMesh, civReact, combat, skiAI, updateSkis, witnessCall, ghosts, pvpHit, sendPresence, updateGhosts, startOnline, sayOnline, openChat, setHero, damagePlayer, AU, sfx, updateAudio, SND_LOOP, footfall, snd };"; fi
  echo "})();"
  echo "</script>"
} > "$OUT"
echo "built $OUT ($(wc -c < "$OUT") bytes)"
