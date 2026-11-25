import assert from 'node:assert/strict'
import {test} from 'node:test'
import {muxMp4Tracks, readMp4Boxes} from '../resources/js/services/mp4-service.js'

function uint(...values: number[]) {
  const buffer = Buffer.alloc(values.length * 4)
  values.forEach((value, index) => buffer.writeUInt32BE(value, index * 4))

  return buffer
}

function box(type: string, ...parts: Uint8Array[]) {
  const body = Buffer.concat(parts)

  return Buffer.concat([uint(body.length + 8), Buffer.from(type), body])
}

function source(handler: 'vide' | 'soun', scale: number, step: number, movieScale = 1000, absolute = false) {
  const mvhd = Buffer.alloc(100)
  mvhd.writeUInt32BE(movieScale, 12)
  const tkhd = Buffer.alloc(84)
  tkhd.writeUInt32BE(1, 12)
  const mdhd = Buffer.alloc(24)
  mdhd.writeUInt32BE(scale, 12)
  const trak = box('trak', box('tkhd', tkhd), box('mdia', box('mdhd', mdhd), box('hdlr', uint(0, 0), Buffer.from(handler), Buffer.alloc(12)),
    box('minf', box('stbl', box('stsd', uint(0, 1), box(handler === 'vide' ? 'vp09' : 'mp4a', Buffer.alloc(24))), box('stts', uint(0, 0)), box('stco', uint(0, 0))))))
  const parts = [box('ftyp', Buffer.from('iso6'), uint(0), Buffer.from('iso6dash')), box('moov', box('mvhd', mvhd), trak, box('mvex', box('trex', uint(0, 1, 1, 0, 0, 0))))]
  let offset = parts.reduce((sum, part) => sum + part.length, 0)

  for (let time = 0; time < scale * 4; time += step) {
    const base = absolute ? Buffer.alloc(8) : Buffer.alloc(0)

    if (absolute) base.writeBigUInt64BE(BigInt(offset))

    const tfhd = box('tfhd', uint(absolute ? 1 : 0x20000, 1), base)
    const tfdt = box('tfdt', uint(0, time))
    let trun = box('trun', uint(0x301, 1, 0, step, 4))
    let moof = box('moof', box('mfhd', uint(0, 1)), box('traf', tfhd, tfdt, trun))
    trun = box('trun', uint(0x301, 1, moof.length + 8, step, 4))
    moof = box('moof', box('mfhd', uint(0, 1)), box('traf', tfhd, tfdt, trun))
    const mdat = box('mdat', Buffer.from(handler === 'vide' ? 'VID0' : 'AUD0'))
    parts.push(moof, mdat)
    offset += moof.length + mdat.length
  }

  return Buffer.concat(parts)
}

function descend(bytes: Uint8Array, parent: any, type: string) {
  return readMp4Boxes(bytes, parent.data, parent.end).find(box => box.type === type)!
}

for (const absolute of [false, true]) {
  test(`mux preserves samples, track clocks, IDs and ${absolute ? 'absolute' : 'relative'} fragment offsets`, async () => {
    const bytes = new Uint8Array(await muxMp4Tracks(source('vide', 1000, 2000, 1000, absolute), source('soun', 48000, 48000, 600)).arrayBuffer())
    const top = readMp4Boxes(bytes)
    const movie = top.find(box => box.type === 'moov')!
    const tracks = readMp4Boxes(bytes, movie.data, movie.end).filter(box => box.type === 'trak')
    const data = new DataView(bytes.buffer)
    assert.equal(tracks.length, 2)
    assert.deepEqual(tracks.map(track => data.getUint32(descend(bytes, track, 'tkhd').data + 12)), [1, 2])
    assert.deepEqual(tracks.map(track => data.getUint32(descend(bytes, track, 'tkhd').data + 20)), [4000, 4000])
    assert.equal(data.getUint32(descend(bytes, movie, 'mvhd').data + 16), 4000)
    const order = []

    for (const fragment of top.filter(box => box.type === 'moof')) {
      const traf = descend(bytes, fragment, 'traf')
      const tfhd = descend(bytes, traf, 'tfhd')
      const trun = descend(bytes, traf, 'trun')
      const id = data.getUint32(tfhd.data + 4)
      const base = data.getUint32(tfhd.data) & 1 ? Number(data.getBigUint64(tfhd.data + 8)) : fragment.start
      const sample = base + data.getInt32(trun.data + 8)
      assert.equal(new TextDecoder().decode(bytes.slice(sample, sample + 4)), id === 1 ? 'VID0' : 'AUD0')
      order.push(id)
    }

    assert.deepEqual(order, [1, 2, 2, 1, 2, 2])
  })
}

test('silent originals are accepted; incomplete and wrong-type tracks are rejected', async () => {
  assert.equal(muxMp4Tracks(source('vide', 1000, 1000)).type, 'video/mp4')
  assert.throws(() => muxMp4Tracks(source('vide', 1000, 1000).subarray(0, -1)), /box length/)
  assert.throws(() => muxMp4Tracks(source('soun', 48000, 48000)), /track type/)
  assert.throws(() => readMp4Boxes(new Uint8Array([0, 0, 0, 4, 109, 111, 111, 118])), /box length/)
})
