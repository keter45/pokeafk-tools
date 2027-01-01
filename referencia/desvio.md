# Desvio no PvP: golpes que marcam o chão

Gerado por `build-reference.mjs`. Não edite à mão. A regra está em `regras.md` ("Desvio").

- **Aviso** = preparo + viagem + atraso do impacto: quanto tempo a marca fica no chão antes do golpe cair. A viagem só conta nos golpes em área com velocidade (Fire Blast, Sludge) e nos que atravessam (Wing Attack, Megahorn, Night Shade), até 3 quadrados.
- **Passos** para sair da marca; cada passo extra custa 0,267 s.
- **Desvio** = clamp(0; 0,7; (aviso − 0,4 s − (passos − 1) × 0,267 s) × 1,4). Com aviso de até 0,4 s ninguém desvia reagindo.
- **Movesets PvP**: em quantos movesets recomendados do Competitivo (lista sem TMs) o golpe aparece.
- Corpo a corpo, "segue o alvo", fúria e campo nunca são desviados e não aparecem aqui.

| Golpe | Forma | Poder | Preparo | Viagem | Aviso | Passos | Desvio | PvP | Movesets PvP |
|---|---|---:|---:|---:|---:|---:|---:|:-:|---:|
| Future Sight | Área no ponto mirado | 80 | 0,3 s | — | 1,8 s | 1 | 70% | — | — |
| Perish Song | Círculo em volta do usuário | 120 | 1,5 s | — | 1,5 s | 2 | 70% | — | — |
| Sky Attack | Investida | 140 | 1,5 s | — | 1,5 s | 1 | 70% | D | — |
| SolarBeam | Feixe | 120 | 1,5 s | — | 1,5 s | 1 | 70% | D | 2 |
| Focus Blast | Área no ponto mirado | 120 | 0,8 s | 0,6 s | 1,4 s | 2 | 70% | D | — |
| Fire Blast | Área no ponto mirado | 120 | 0,8 s | 0,43 s | 1,23 s | 2 | 70% | D | — |
| Razor Wind | Cone | 80 | 1,2 s | — | 1,2 s | 2 | 70% | D | — |
| Shadow Force | Salto | 120 | 1,2 s | — | 1,2 s | 2 | 70% | D | 1 |
| Sludge | Área no ponto mirado | 65 | 0,6 s | 0,6 s | 1,2 s | 1 | 70% | D | — |
| Bounce | Salto | 85 | 1 s | — | 1 s | 1 | 70% | D | 1 |
| Dig | Salto | 60 | 1 s | — | 1 s | 1 | 70% | D | 3 |
| Dive | Salto | 60 | 1 s | — | 1 s | 1 | 70% | D | 12 |
| Fly | Salto | 70 | 1 s | — | 1 s | 1 | 70% | D | 4 |
| Skull Bash | Investida | 100 | 1 s | — | 1 s | 1 | 70% | C | — |
| Egg Bomb | Área no ponto mirado | 100 | 0,8 s | — | 0,8 s | 1 | 56% | D | — |
| Fissure | Feixe | — | 0,8 s | — | 0,8 s | 1 | 56% | — | — |
| Gunk Shot | Área no ponto mirado | 120 | 0,8 s | — | 0,8 s | 1 | 56% | D | — |
| Night Shade | Projétil | — | 0,2 s | 0,6 s | 0,8 s | 1 | 56% | — | — |
| Explosion | Círculo em volta do usuário | 250 | 1 s | — | 1 s | 2 | 47% | — | — |
| Selfdestruct | Círculo em volta do usuário | 200 | 1 s | — | 1 s | 2 | 47% | — | — |
| Megahorn | Investida | 120 | 0,5 s | 0,19 s | 0,69 s | 1 | 40% | C | 1 |
| Whirlwind | Cone | 30 | 0,9 s | — | 0,9 s | 2 | 33% | D | — |
| Aeroblast | Feixe | 100 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Fire Spin | Área no ponto mirado | 15 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Frenzy Plant | Feixe | 150 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Hammer Arm | Círculo em volta do usuário | 100 | 0,6 s | — | 0,6 s | 1 | 28% | D | 3 |
| Hydro Cannon | Feixe | 150 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Hydro Pump | Feixe | 120 | 0,6 s | — | 0,6 s | 1 | 28% | D | 7 |
| Hyper Beam | Feixe | 150 | 0,6 s | — | 0,6 s | 1 | 28% | C | 2 |
| Present | Área no ponto mirado | — | 0,6 s | — | 0,6 s | 1 | 28% | — | — |
| Roar of Time | Feixe | 150 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Rock Slide | Área no ponto mirado | 75 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Rock Tomb | Área no ponto mirado | 50 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Rock Wrecker | Feixe | 150 | 0,6 s | — | 0,6 s | 1 | 28% | C | 1 |
| Sand Tomb | Área no ponto mirado | 15 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Seed Bomb | Área no ponto mirado | 80 | 0,6 s | — | 0,6 s | 1 | 28% | C | — |
| Sludge Bomb | Área no ponto mirado | 90 | 0,6 s | — | 0,6 s | 1 | 28% | B | 2 |
| Stone Edge | Feixe | 100 | 0,6 s | — | 0,6 s | 1 | 28% | C | 4 |
| Water Pulse | Área no ponto mirado | 60 | 0,6 s | — | 0,6 s | 1 | 28% | C | 4 |
| Whirlpool | Área no ponto mirado | 15 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Ice Shard | Projétil | 20×6 | 0 s | — | 0 s | 1 | 25% | C | 5 |
| Blast Burn | Área no ponto mirado | 150 | 0,8 s | — | 0,8 s | 2 | 19% | C | — |
| Blizzard | Área no ponto mirado | 120 | 0,8 s | — | 0,8 s | 2 | 19% | C | 2 |
| Judgment | Área no ponto mirado | 100 | 0,8 s | — | 0,8 s | 2 | 19% | C | — |
| Magma Storm | Área no ponto mirado | 120 | 0,8 s | — | 0,8 s | 2 | 19% | D | — |
| Psycho Boost | Área no ponto mirado | 140 | 0,8 s | — | 0,8 s | 2 | 19% | D | 1 |
| Brave Bird | Salto | 120 | 0,5 s | — | 0,5 s | 1 | 14% | C | 1 |
| Cross Chop | Cone | 100 | 0,5 s | — | 0,5 s | 1 | 14% | C | 1 |
| Double-Edge | Investida | 120 | 0,5 s | — | 0,5 s | 1 | 14% | S | 4 |
| Dragon Rush | Cone | 100 | 0,5 s | — | 0,5 s | 1 | 14% | C | 1 |
| Earth Power | Área no ponto mirado | 90 | 0,5 s | — | 0,5 s | 1 | 14% | C | 4 |
| Head Smash | Investida | 150 | 0,5 s | — | 0,5 s | 1 | 14% | B | 1 |
| Wood Hammer | Cone | 120 | 0,5 s | — | 0,5 s | 1 | 14% | C | 4 |
| Low Kick | Investida | 60 | 0,3 s | 0,19 s | 0,49 s | 1 | 12% | B | 1 |
| Wing Attack | Investida | 60 | 0,3 s | 0,19 s | 0,49 s | 1 | 12% | B | 4 |
| Attack Order | Área no ponto mirado | 35 | 0,6 s | — | 0,6 s | 3 | — | D | — |
| Earthquake | Círculo em volta do usuário | 100 | 0,6 s | — | 0,6 s | 2 | — | B | 12 |
| Eruption | Círculo em volta do usuário | — | 0,6 s | — | 0,6 s | 2 | — | — | — |
| Giga Impact | Círculo em volta do usuário | 150 | 0,6 s | — | 0,6 s | 2 | — | C | 1 |
| Mud Bomb | Área no ponto mirado | 65 | 0,6 s | — | 0,6 s | 2 | — | C | 2 |
| Psychic | Círculo em volta do usuário | 90 | 0,6 s | — | 0,6 s | 2 | — | C | 18 |
| Seed Flare | Círculo em volta do usuário | 120 | 0,6 s | — | 0,6 s | 2 | — | D | 1 |
| Spacial Rend | Área no ponto mirado | 100 | 0,6 s | — | 0,6 s | 2 | — | C | 1 |
| Water Spout | Círculo em volta do usuário | — | 0,6 s | — | 0,6 s | 2 | — | — | — |
| X-Scissor | Área no ponto mirado | 80 | 0,6 s | — | 0,6 s | 2 | — | C | 9 |
| Heat Wave | Cone | 100 | 0,5 s | — | 0,5 s | 2 | — | B | 7 |
| Leaf Storm | Cone | 130 | 0,5 s | — | 0,5 s | 2 | — | D | 5 |
| Overheat | Cone | 140 | 0,5 s | — | 0,5 s | 2 | — | D | — |
| Aqua Tail | Cone | 90 | 0,4 s | — | 0,4 s | 1 | — | C | 4 |
| Aurora Beam | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 2 |
| Bide | Círculo em volta do usuário | 60 | 0,4 s | — | 0,4 s | 1 | — | — | — |
| Brine | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | C | — |
| BubbleBeam | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 9 |
| Charge Beam | Feixe | 50 | 0,4 s | — | 0,4 s | 1 | — | C | 2 |
| Comet Punch | Feixe | 18×3 | 0,4 s | — | 0,4 s | 1 | — | C | — |
| Dark Pulse | Feixe | 80 | 0,4 s | — | 0,4 s | 1 | — | B | 6 |
| Dazzling Gleam | Círculo em volta do usuário | 80 | 0,4 s | — | 0,4 s | 2 | — | C | 1 |
| Discharge | Círculo em volta do usuário | 80 | 0,4 s | — | 0,4 s | 2 | — | C | 7 |
| Dragon Rage | Feixe | — | 0,4 s | — | 0,4 s | 1 | — | — | — |
| Flash Cannon | Feixe | 80 | 0,4 s | — | 0,4 s | 1 | — | C | 1 |
| Gyro Ball | Círculo em volta do usuário | 60 | 0,4 s | — | 0,4 s | 1 | — | C | 1 |
| Ice Beam | Feixe | 95 | 0,4 s | — | 0,4 s | 1 | — | A | 9 |
| Lava Plume | Círculo em volta do usuário | 80 | 0,4 s | — | 0,4 s | 2 | — | C | 6 |
| Magnitude | Círculo em volta do usuário | — | 0,4 s | — | 0,4 s | 2 | — | — | — |
| Metal Burst | Círculo em volta do usuário | 60 | 0,4 s | — | 0,4 s | 1 | — | C | 4 |
| Mirror Shot | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | C | 1 |
| Psybeam | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 13 |
| Psycho Cut | Feixe | 70 | 0,4 s | — | 0,4 s | 1 | — | C | 3 |
| Rapid Spin | Círculo em volta do usuário | 20 | 0,4 s | — | 0,4 s | 1 | — | C | — |
| Signal Beam | Feixe | 75 | 0,4 s | — | 0,4 s | 1 | — | B | 2 |
| Smog | Feixe | 20 | 0,4 s | — | 0,4 s | 1 | — | D | — |
| Spark | Círculo em volta do usuário | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 3 |
| Stomp | Círculo em volta do usuário | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 4 |
| Thunderbolt | Feixe | 95 | 0,4 s | — | 0,4 s | 1 | — | A | 1 |
| Tri Attack | Feixe | 80 | 0,4 s | — | 0,4 s | 1 | — | C | 1 |
| Water Gun | Feixe | 40 | 0,4 s | — | 0,4 s | 1 | — | B | 2 |
| Acid | Cone | 40 | 0,3 s | — | 0,3 s | 1 | — | B | 1 |
| Aerial Ace | Investida | 60 | 0,3 s | — | 0,3 s | 1 | — | A | 4 |
| Air Cutter | Cone | 55 | 0,3 s | — | 0,3 s | 2 | — | B | 1 |
| Air Slash | Cone | 75 | 0,3 s | — | 0,3 s | 1 | — | C | 6 |
| Bubble | Cone | 20 | 0,3 s | — | 0,3 s | 2 | — | C | — |
| Bug Buzz | Cone | 90 | 0,3 s | — | 0,3 s | 2 | — | C | 9 |
| Chatter | Cone | 60 | 0,3 s | — | 0,3 s | 2 | — | C | 1 |
| Close Combat | Salto | 120 | 0,3 s | — | 0,3 s | 1 | — | C | 6 |
| Cross Poison | Área no ponto mirado | 70 | 0,3 s | — | 0,3 s | 2 | — | C | 1 |
| Disarming Voice | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | C | 1 |
| Doom Desire | Área no ponto mirado | 120 | 0,3 s | — | 0,3 s | 1 | — | — | — |
| Dragon Pulse | Cone | 90 | 0,3 s | — | 0,3 s | 1 | — | C | 4 |
| DragonBreath | Cone | 60 | 0,3 s | — | 0,3 s | 2 | — | B | 5 |
| Fairy Wind | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | B | — |
| Flame Wheel | Investida | 60 | 0,3 s | — | 0,3 s | 1 | — | S | 3 |
| Flamethrower | Cone | 95 | 0,3 s | — | 0,3 s | 2 | — | B | 16 |
| Gust | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | B | 8 |
| Hi Jump Kick | Investida | 85 | 0,3 s | — | 0,3 s | 1 | — | S | 2 |
| Hyper Voice | Cone | 90 | 0,3 s | — | 0,3 s | 2 | — | C | 1 |
| Ice Ball | Investida | 30 | 0,3 s | — | 0,3 s | 1 | — | C | — |
| Icy Wind | Cone | 55 | 0,3 s | — | 0,3 s | 2 | — | C | 5 |
| Jump Kick | Investida | 70 | 0,3 s | — | 0,3 s | 1 | — | S | 2 |
| Muddy Water | Cone | 95 | 0,3 s | — | 0,3 s | 2 | — | C | 3 |
| Night Slash | Cone | 70 | 0,3 s | — | 0,3 s | 1 | — | C | 7 |
| Ominous Wind | Cone | 60 | 0,3 s | — | 0,3 s | 2 | — | D | 2 |
| Pin Missile | Cone | 14×3 | 0,3 s | — | 0,3 s | 3 | — | C | 1 |
| Powder Snow | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | B | — |
| Power Gem | Cone | 70 | 0,3 s | — | 0,3 s | 1 | — | C | 2 |
| Razor Leaf | Cone | 55 | 0,3 s | — | 0,3 s | 2 | — | B | 1 |
| Rolling Kick | Círculo em volta do usuário | 60 | 0,3 s | — | 0,3 s | 1 | — | B | 2 |
| Rollout | Investida | 30 | 0,3 s | — | 0,3 s | 1 | — | C | — |
| Silver Wind | Cone | 60 | 0,3 s | — | 0,3 s | 2 | — | D | 5 |
| Snore | Cone | 40 | 0,3 s | — | 0,3 s | 1 | — | — | — |
| Surf | Cone | 95 | 0,3 s | — | 0,3 s | 2 | — | B | 36 |
| Take Down | Investida | 90 | 0,3 s | — | 0,3 s | 1 | — | S | 5 |
| Thunder | Área no ponto mirado | 120 | 0,3 s | — | 0,3 s | 1 | — | B | 9 |
| Twister | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | C | — |
| Uproar | Cone | 50 | 0,3 s | — | 0,3 s | 2 | — | D | 2 |
| ViceGrip | Cone | 55 | 0,3 s | — | 0,3 s | 1 | — | A | — |
| AncientPower | Projétil | 60 | 0,2 s | — | 0,2 s | 1 | — | D | 5 |
| Barrage | Projétil | 15×3 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Bone Club | Projétil | 65 | 0,2 s | — | 0,2 s | 1 | — | S | — |
| Bone Rush | Projétil | 25×3 | 0,2 s | — | 0,2 s | 1 | — | B | 1 |
| Bonemerang | Projétil | 50×2 | 0,2 s | — | 0,2 s | 1 | — | A | 1 |
| Bullet Seed | Projétil | 10×3 | 0,2 s | — | 0,2 s | 1 | — | A | — |
| Ember | Projétil | 40 | 0,2 s | — | 0,2 s | 1 | — | A | 6 |
| Fling | Projétil | — | 0,2 s | — | 0,2 s | 1 | — | C | 2 |
| Hidden Power | Projétil | — | 0,2 s | — | 0,2 s | 1 | — | — | 1 |
| Luster Purge | Projétil | 70 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| Mist Ball | Projétil | 70 | 0,2 s | — | 0,2 s | 1 | — | C | — |
| Moonblast | Projétil | 95 | 0,2 s | — | 0,2 s | 1 | — | S | 6 |
| Mud Shot | Projétil | 55 | 0,2 s | — | 0,2 s | 1 | — | B | 1 |
| Mud-Slap | Projétil | 20 | 0,2 s | — | 0,2 s | 1 | — | D | 29 |
| Natural Gift | Projétil | 60 | 0,2 s | — | 0,2 s | 1 | — | B | 3 |
| Octazooka | Projétil | 65 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| Pay Day | Projétil | 40 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Poison Sting | Projétil | 15 | 0,2 s | — | 0,2 s | 1 | — | C | — |
| Rock Blast | Projétil | 25×3 | 0,2 s | — | 0,2 s | 1 | — | B | 2 |
| Rock Throw | Projétil | 50 | 0,2 s | — | 0,2 s | 1 | — | B | 4 |
| Sacred Fire | Projétil | 100 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| SonicBoom | Projétil | — | 0,2 s | — | 0,2 s | 1 | — | — | — |
| Spike Cannon | Projétil | 20×3 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Spit Up | Projétil | 100 | 0,2 s | — | 0,2 s | 1 | — | — | — |
| ThunderShock | Projétil | 40 | 0,2 s | — | 0,2 s | 1 | — | S | 4 |
| Twineedle | Projétil | 25×2 | 0,2 s | — | 0,2 s | 1 | — | A | — |
| U-turn | Salto | 70 | 0,2 s | — | 0,2 s | 1 | — | C | — |
| Weather Ball | Projétil | 50 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| Zap Cannon | Projétil | 100 | 0,2 s | — | 0,2 s | 1 | — | C | 3 |
| Avalanche | Cone | 60 | 0,1 s | — | 0,1 s | 1 | — | C | — |
| Flare Blitz | Investida | 120 | 0 s | 0,1 s | 0,1 s | 1 | — | B | 2 |
| Aqua Jet | Feixe | 40 | 0 s | — | 0 s | 1 | — | A | — |
| ExtremeSpeed | Investida | 80 | 0 s | — | 0 s | 1 | — | C | — |
| Feint | Projétil | 50 | 0 s | — | 0 s | 1 | — | C | 2 |
| Mach Punch | Investida | 40 | 0 s | — | 0 s | 1 | — | A | 2 |
| Quick Attack | Investida | 40 | 0 s | — | 0 s | 1 | — | A | 4 |
| Shadow Sneak | Salto | 40 | 0 s | — | 0 s | 1 | — | A | 2 |
| Vacuum Wave | Cone | 40 | 0 s | — | 0 s | 1 | — | A | — |
