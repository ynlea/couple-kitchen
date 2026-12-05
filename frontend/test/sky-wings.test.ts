import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEGACY_SKY_MAP_CHILD_EXPANSIONS,
  SKY_MAP_CHILDREN,
  SKY_MAP_GROUPS,
  SKY_WINGS_ROUND_CAPACITY,
  applySkyMapChildChange,
  findFirstIncompleteGroupId,
  findReconcileWingMatches,
  normalizeSkyMapChildIds,
  sumSkyMapChildWings
} from '../src/constants/sky-wings.ts'

test('all groups sum to their declared wings and round capacity (125)', () => {
  const uniqueIds = new Set<string>()
  let totalWings = 0

  for (const group of SKY_MAP_GROUPS) {
    const groupSum = group.children.reduce((sum, child) => sum + child.wings, 0)
    assert.equal(groupSum, group.wings, `group ${group.id} wings mismatch`)
    totalWings += groupSum

    for (const child of group.children) {
      assert.equal(uniqueIds.has(child.id), false, `duplicate child id: ${child.id}`)
      uniqueIds.add(child.id)
    }
  }

  assert.equal(totalWings, SKY_WINGS_ROUND_CAPACITY)
  assert.equal(SKY_MAP_CHILDREN.length, 47)
})

test('main maps match the 2026-12-04 final split table (79 main wings)', () => {
  const byGroup = new Map(SKY_MAP_GROUPS.map(group => [group.id, group]))
  const mainSegments: Record<string, Array<[string, number]>> = {
    dawn: [['主图', 7]],
    prairie: [
      ['蝴蝶平原', 3],
      ['幽光山洞', 2],
      ['云顶浮石', 2],
      ['三塔图', 5],
      ['八人门', 1]
    ],
    forest: [
      ['静谧庭院', 2],
      ['荧光森林', 4],
      ['密林遗迹', 3],
      ['秘密花园', 2],
      ['地下溶洞', 4],
      ['神庙', 1]
    ],
    valley: [
      ['溜冰场', 3],
      ['滑行赛道', 1],
      ['霞光城', 2],
      ['飞行赛道', 2],
      ['竞技场', 2],
      ['神庙', 1]
    ],
    wasteland: [
      ['边陲荒野', 2],
      ['一龙图', 2],
      ['四龙图', 4],
      ['沉船', 3],
      ['远古战场', 2],
      ['神庙', 1]
    ],
    vault: [
      ['一层', 1],
      ['三四层', 3],
      ['五层', 1],
      ['顶层', 1],
      ['档案阁', 2]
    ],
    eden: [['暴风眼', 10]]
  }

  let mainTotal = 0
  for (const [groupId, expectedPrefix] of Object.entries(mainSegments)) {
    const group = byGroup.get(groupId)
    assert.ok(group, `missing group ${groupId}`)
    const actualPrefix = group.children.slice(0, expectedPrefix.length).map(child => [child.name, child.wings])
    assert.deepEqual(actualPrefix, expectedPrefix, `main split mismatch in ${groupId}`)
    mainTotal += expectedPrefix.reduce((sum, [, wings]) => sum + wings, 0)
  }

  assert.equal(mainTotal, 79)
})

test('normalizeSkyMapChildIds migrates legacy main-map ids without wing loss', () => {
  const expectedLegacyWings: Record<string, number> = {
    'prairie-main': 13,
    'forest-main': 16,
    'valley-main': 11,
    'wasteland-main': 14,
    'vault-main': 8
  }

  for (const [legacyId, expectedWings] of Object.entries(expectedLegacyWings)) {
    const expanded = normalizeSkyMapChildIds([legacyId])
    assert.deepEqual(expanded, [...LEGACY_SKY_MAP_CHILD_EXPANSIONS[legacyId]])
    assert.equal(sumSkyMapChildWings(expanded), expectedWings)
  }

  // Deduplicates overlapping legacy + new ids and strips invalid entries
  const mixed = normalizeSkyMapChildIds([
    'dawn-main',
    'prairie-main',
    'prairie-butterfly',
    'unknown-map',
    42,
    'eden-storm'
  ])
  assert.deepEqual(mixed, [
    'dawn-main',
    'prairie-butterfly',
    'prairie-cave',
    'prairie-bird-nest',
    'prairie-village',
    'prairie-eight-player',
    'eden-storm'
  ])
  assert.equal(sumSkyMapChildWings(mixed), 7 + 13 + 10)
})

test('applySkyMapChildChange adds and removes without double counting', () => {
  const added = applySkyMapChildChange(
    ['prairie-butterfly'],
    ['prairie-butterfly', 'prairie-cave', 'prairie-bird-nest'],
    true
  )
  assert.deepEqual(added.changedIds, ['prairie-cave', 'prairie-bird-nest'])
  assert.deepEqual(added.nextIds, ['prairie-butterfly', 'prairie-cave', 'prairie-bird-nest'])
  assert.equal(added.deltaWings, 4)

  const removed = applySkyMapChildChange(
    added.nextIds,
    ['prairie-cave', 'dawn-main'],
    false
  )
  assert.deepEqual(removed.changedIds, ['prairie-cave'])
  assert.deepEqual(removed.nextIds, ['prairie-butterfly', 'prairie-bird-nest'])
  assert.equal(removed.deltaWings, -2)
})

test('findReconcileWingMatches supports both missed-wing and unrecorded-map checks with current realm priority', () => {
  const collected = ['dawn-main', 'prairie-butterfly', 'forest-courtyard', 'forest-clearing']

  // Tool > Game by 2 wings: finds collected 2-wing maps, prioritizing forest
  const overMatches = findReconcileWingMatches(collected, 2, 'forest')
  assert.deepEqual(
    overMatches.map(item => item.child.id),
    ['forest-courtyard', 'forest-clearing']
  )

  // Game > Tool by 2 wings: finds missing 2-wing maps, prioritizing prairie
  const underMatches = findReconcileWingMatches(collected, -2, 'prairie')
  assert.equal(underMatches[0]?.groupId, 'prairie')
  assert.equal(underMatches[1]?.groupId, 'prairie')
  assert.equal(underMatches.every(item => item.child.wings === 2 && !collected.includes(item.child.id)), true)
})

test('findFirstIncompleteGroupId locates the first realm with any uncollected map across squad', () => {
  const dawnAll = SKY_MAP_GROUPS[0].children.map(child => child.id)
  const prairieAll = SKY_MAP_GROUPS[1].children.map(child => child.id)

  // Account A finished dawn + prairie, Account B only finished dawn -> stops at prairie
  assert.equal(
    findFirstIncompleteGroupId([[...dawnAll, ...prairieAll], [...dawnAll]]),
    'prairie'
  )

  // Both finished dawn + prairie -> advances to forest
  assert.equal(
    findFirstIncompleteGroupId([[...dawnAll, ...prairieAll], [...dawnAll, ...prairieAll]]),
    'forest'
  )
})
