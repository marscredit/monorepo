'use strict'
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
// chfast/ethash test/unittests/test_cases.hpp, epoch 0
const input='0 2a8de2adf89af77358250bf908bf04ba94a6e8c3ba87775564a41d269a05e4ce 4242424242424242\n'
const output=execFileSync(__dirname+'/verify',[],{input,timeout:60000,encoding:'utf8'})
assert.deepEqual(output.trim().split(' '),['dd47fd2d98db51078356852d7c4014e6a5d6c387c35f40e2875b74a256ed7906','58f759ede17a706c93f13030328bcea40c1d1341fb26f2facd21ceb0dae57017','0'.repeat(64)])
console.log('Native vector passed')
