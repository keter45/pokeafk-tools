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
| SolarBeam | Feixe | 120 | 1,5 s | — | 1,5 s | 1 | 70% | D | 1 |
| Fire Blast | Área no ponto mirado | 120 | 0,8 s | 0,43 s | 1,23 s | 2 | 70% | D | — |
| Razor Wind | Cone | 80 | 1,2 s | — | 1,2 s | 2 | 70% | D | — |
| Sludge | Área no ponto mirado | 65 | 0,6 s | 0,6 s | 1,2 s | 1 | 70% | D | — |
| Bounce | Salto | 85 | 1 s | — | 1 s | 1 | 70% | D | 1 |
| Dig | Salto | 60 | 1 s | — | 1 s | 1 | 70% | D | 3 |
| Dive | Salto | 60 | 1 s | — | 1 s | 1 | 70% | D | 9 |
| Fly | Salto | 70 | 1 s | — | 1 s | 1 | 70% | D | 9 |
| Skull Bash | Investida | 100 | 1 s | — | 1 s | 1 | 70% | C | — |
| Egg Bomb | Área no ponto mirado | 100 | 0,8 s | — | 0,8 s | 1 | 56% | D | — |
| Fissure | Feixe | — | 0,8 s | — | 0,8 s | 1 | 56% | — | — |
| Night Shade | Projétil | — | 0,2 s | 0,6 s | 0,8 s | 1 | 56% | — | 1 |
| Explosion | Círculo em volta do usuário | 250 | 1 s | — | 1 s | 2 | 47% | — | — |
| Selfdestruct | Círculo em volta do usuário | 200 | 1 s | — | 1 s | 2 | 47% | — | — |
| Megahorn | Investida | 120 | 0,5 s | 0,19 s | 0,69 s | 1 | 40% | C | — |
| Aeroblast | Feixe | 100 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Fire Spin | Área no ponto mirado | 15 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Hydro Pump | Feixe | 120 | 0,6 s | — | 0,6 s | 1 | 28% | D | 5 |
| Hyper Beam | Feixe | 150 | 0,6 s | — | 0,6 s | 1 | 28% | C | 1 |
| Present | Área no ponto mirado | — | 0,6 s | — | 0,6 s | 1 | 28% | — | — |
| Rock Slide | Área no ponto mirado | 75 | 0,6 s | — | 0,6 s | 1 | 28% | D | 3 |
| Rock Tomb | Área no ponto mirado | 50 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Sand Tomb | Área no ponto mirado | 15 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Seed Bomb | Área no ponto mirado | 80 | 0,6 s | — | 0,6 s | 1 | 28% | C | 1 |
| Sludge Bomb | Área no ponto mirado | 90 | 0,6 s | — | 0,6 s | 1 | 28% | C | 4 |
| Water Pulse | Área no ponto mirado | 60 | 0,6 s | — | 0,6 s | 1 | 28% | C | 3 |
| Whirlpool | Área no ponto mirado | 15 | 0,6 s | — | 0,6 s | 1 | 28% | D | — |
| Blizzard | Área no ponto mirado | 120 | 0,8 s | — | 0,8 s | 2 | 19% | D | 1 |
| Psycho Boost | Área no ponto mirado | 140 | 0,8 s | — | 0,8 s | 2 | 19% | D | 1 |
| Double-Edge | Investida | 120 | 0,5 s | — | 0,5 s | 1 | 14% | S | 4 |
| Low Kick | Investida | 60 | 0,3 s | 0,19 s | 0,49 s | 1 | 12% | B | 3 |
| Wing Attack | Investida | 60 | 0,3 s | 0,19 s | 0,49 s | 1 | 12% | B | 4 |
| Whirlwind | Cone | 30 | 0,9 s | — | 0,9 s | 3 | — | D | — |
| Earthquake | Círculo em volta do usuário | 100 | 0,6 s | — | 0,6 s | 2 | — | C | 11 |
| Eruption | Círculo em volta do usuário | — | 0,6 s | — | 0,6 s | 2 | — | — | — |
| Psychic | Círculo em volta do usuário | 90 | 0,6 s | — | 0,6 s | 2 | — | C | 18 |
| Water Spout | Círculo em volta do usuário | — | 0,6 s | — | 0,6 s | 2 | — | — | — |
| Cross Chop | Cone | 100 | 0,5 s | — | 0,5 s | 2 | — | D | — |
| Heat Wave | Cone | 100 | 0,5 s | — | 0,5 s | 2 | — | C | 1 |
| Leaf Storm | Cone | 130 | 0,5 s | — | 0,5 s | 2 | — | C | — |
| Overheat | Cone | 140 | 0,5 s | — | 0,5 s | 2 | — | C | — |
| Aurora Beam | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 3 |
| Bide | Círculo em volta do usuário | 60 | 0,4 s | — | 0,4 s | 1 | — | — | — |
| BubbleBeam | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 6 |
| Comet Punch | Feixe | 18×3 | 0,4 s | — | 0,4 s | 1 | — | C | — |
| Dark Pulse | Feixe | 80 | 0,4 s | — | 0,4 s | 1 | — | B | 1 |
| Dazzling Gleam | Círculo em volta do usuário | 80 | 0,4 s | — | 0,4 s | 2 | — | C | 3 |
| Discharge | Círculo em volta do usuário | 80 | 0,4 s | — | 0,4 s | 1 | — | C | 10 |
| Dragon Rage | Feixe | — | 0,4 s | — | 0,4 s | 1 | — | — | — |
| Ice Beam | Feixe | 95 | 0,4 s | — | 0,4 s | 1 | — | B | 7 |
| Magnitude | Círculo em volta do usuário | — | 0,4 s | — | 0,4 s | 2 | — | — | — |
| Psybeam | Feixe | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 14 |
| Rapid Spin | Círculo em volta do usuário | 20 | 0,4 s | — | 0,4 s | 1 | — | C | — |
| Signal Beam | Feixe | 75 | 0,4 s | — | 0,4 s | 1 | — | B | — |
| Smog | Feixe | 20 | 0,4 s | — | 0,4 s | 1 | — | D | 1 |
| Spark | Círculo em volta do usuário | 65 | 0,4 s | — | 0,4 s | 1 | — | B | — |
| Stomp | Círculo em volta do usuário | 65 | 0,4 s | — | 0,4 s | 1 | — | B | 3 |
| Thunderbolt | Feixe | 95 | 0,4 s | — | 0,4 s | 1 | — | A | 2 |
| Tri Attack | Feixe | 80 | 0,4 s | — | 0,4 s | 1 | — | C | 2 |
| Water Gun | Feixe | 40 | 0,4 s | — | 0,4 s | 1 | — | B | 6 |
| Acid | Cone | 40 | 0,3 s | — | 0,3 s | 1 | — | B | — |
| Aerial Ace | Investida | 60 | 0,3 s | — | 0,3 s | 1 | — | A | — |
| Air Cutter | Cone | 55 | 0,3 s | — | 0,3 s | 2 | — | B | — |
| Bubble | Cone | 20 | 0,3 s | — | 0,3 s | 2 | — | C | — |
| Disarming Voice | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | C | 2 |
| Doom Desire | Área no ponto mirado | 120 | 0,3 s | — | 0,3 s | 1 | — | — | — |
| DragonBreath | Cone | 60 | 0,3 s | — | 0,3 s | 2 | — | B | 3 |
| Fairy Wind | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | B | 1 |
| Flame Wheel | Investida | 60 | 0,3 s | — | 0,3 s | 1 | — | S | 1 |
| Flamethrower | Cone | 95 | 0,3 s | — | 0,3 s | 2 | — | B | 13 |
| Gust | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | B | 5 |
| Hi Jump Kick | Investida | 85 | 0,3 s | — | 0,3 s | 1 | — | S | 1 |
| Hyper Voice | Cone | 90 | 0,3 s | — | 0,3 s | 2 | — | C | — |
| Ice Ball | Investida | 30 | 0,3 s | — | 0,3 s | 1 | — | C | — |
| Icy Wind | Cone | 55 | 0,3 s | — | 0,3 s | 2 | — | C | 3 |
| Jump Kick | Investida | 70 | 0,3 s | — | 0,3 s | 1 | — | S | — |
| Muddy Water | Cone | 95 | 0,3 s | — | 0,3 s | 2 | — | C | — |
| Pin Missile | Cone | 14×3 | 0,3 s | — | 0,3 s | 3 | — | C | — |
| Powder Snow | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | C | 1 |
| Razor Leaf | Cone | 55 | 0,3 s | — | 0,3 s | 2 | — | B | 1 |
| Rolling Kick | Cone | 60 | 0,3 s | — | 0,3 s | 1 | — | C | 2 |
| Rollout | Investida | 30 | 0,3 s | — | 0,3 s | 1 | — | C | — |
| Silver Wind | Cone | 60 | 0,3 s | — | 0,3 s | 2 | — | D | 4 |
| Snore | Cone | 40 | 0,3 s | — | 0,3 s | 1 | — | — | — |
| Surf | Cone | 95 | 0,3 s | — | 0,3 s | 2 | — | B | 31 |
| Take Down | Investida | 90 | 0,3 s | — | 0,3 s | 1 | — | S | 6 |
| Thunder | Área no ponto mirado | 120 | 0,3 s | — | 0,3 s | 1 | — | C | 5 |
| Twister | Cone | 40 | 0,3 s | — | 0,3 s | 2 | — | C | 1 |
| Uproar | Cone | 50 | 0,3 s | — | 0,3 s | 2 | — | D | 2 |
| ViceGrip | Cone | 55 | 0,3 s | — | 0,3 s | 1 | — | B | 2 |
| AncientPower | Projétil | 60 | 0,2 s | — | 0,2 s | 1 | — | D | 4 |
| Barrage | Projétil | 15×3 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Bone Club | Projétil | 65 | 0,2 s | — | 0,2 s | 1 | — | A | — |
| Bone Rush | Projétil | 25×3 | 0,2 s | — | 0,2 s | 1 | — | C | — |
| Bonemerang | Projétil | 50×2 | 0,2 s | — | 0,2 s | 1 | — | B | 1 |
| Bullet Seed | Projétil | 10×3 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Ember | Projétil | 40 | 0,2 s | — | 0,2 s | 1 | — | A | 10 |
| Hidden Power | Projétil | — | 0,2 s | — | 0,2 s | 1 | — | — | 1 |
| Luster Purge | Projétil | 70 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| Mist Ball | Projétil | 70 | 0,2 s | — | 0,2 s | 1 | — | C | — |
| Moonblast | Projétil | 95 | 0,2 s | — | 0,2 s | 1 | — | S | 7 |
| Mud Shot | Projétil | 55 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Mud-Slap | Projétil | 20 | 0,2 s | — | 0,2 s | 1 | — | D | 36 |
| Octazooka | Projétil | 65 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| Pay Day | Projétil | 40 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Poison Sting | Projétil | 15 | 0,2 s | — | 0,2 s | 1 | — | C | 2 |
| Rock Blast | Projétil | 25×3 | 0,2 s | — | 0,2 s | 1 | — | C | 3 |
| Rock Throw | Projétil | 50 | 0,2 s | — | 0,2 s | 1 | — | B | 4 |
| Sacred Fire | Projétil | 100 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| SonicBoom | Projétil | — | 0,2 s | — | 0,2 s | 1 | — | — | 2 |
| Spike Cannon | Projétil | 20×3 | 0,2 s | — | 0,2 s | 1 | — | B | — |
| Spit Up | Projétil | 100 | 0,2 s | — | 0,2 s | 1 | — | — | — |
| ThunderShock | Projétil | 40 | 0,2 s | — | 0,2 s | 1 | — | A | 5 |
| Twineedle | Projétil | 25×2 | 0,2 s | — | 0,2 s | 1 | — | A | 2 |
| Weather Ball | Projétil | 50 | 0,2 s | — | 0,2 s | 1 | — | C | 1 |
| Zap Cannon | Projétil | 100 | 0,2 s | — | 0,2 s | 1 | — | D | 2 |
| ExtremeSpeed | Investida | 80 | 0 s | — | 0 s | 1 | — | C | 1 |
| Mach Punch | Investida | 40 | 0 s | — | 0 s | 1 | — | A | 1 |
| Quick Attack | Investida | 40 | 0 s | — | 0 s | 1 | — | A | 10 |
