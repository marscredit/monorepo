// One line per verified nonce. Use the light cache; no DAG mining loop.
#include <ethash/ethash.h>
#include <iostream>
#include <memory>
#include <string>
#include <iomanip>
#include <cstdint>
using namespace std;
void printHash(const ethash_hash256& value) {
    for(auto byte:value.bytes) cout << hex << setfill('0') << setw(2) << unsigned(byte);
    cout << dec;
}
int main() {
    int epoch=-1, next;
    unique_ptr<ethash_epoch_context, decltype(&ethash_destroy_epoch_context)> cache(nullptr,ethash_destroy_epoch_context);
    string header, nonce;
    while(cin >> next >> header >> nonce) {
        if(next<0 || next>32639 || header.size()!=64 || nonce.size()!=16) return 2;
        if(next!=epoch){
            cache.reset(ethash_create_epoch_context(next));
            if(!cache) return 3;
            epoch=next;
        }
        ethash_hash256 h{};
        for(int i=0;i<32;i++) h.bytes[i]=uint8_t(stoul(header.substr(2*i,2),nullptr,16));
        auto result=ethash_hash(cache.get(),&h,stoull(nonce,nullptr,16));
        printHash(result.final_hash); cout << ' '; printHash(result.mix_hash); cout << ' ';
        printHash(ethash_calculate_epoch_seed(epoch)); cout << endl;
    }
}
