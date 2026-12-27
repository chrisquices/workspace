#include "apple.hpp"
#include "contract.hpp"
#include "core/mcp.hpp"
#include "job.hpp"
#include <algorithm>
#include <csignal>

namespace gm {
static void execute(const cli_contract::Input& in,Network& net) {
    auto op=in.operation();
    net.warm=cli_contract::worker::active();
    if(in.has_id() && in.id().size()>512) throw Invalid("File IDs must be 1 to 512 bytes.");
    if(op=="upsert") {
        auto levels=std::begin(Options::levels);
        Options opts{int(std::find(levels,std::end(Options::levels),in.accuracy())-levels),
                     in.ocr(),in.visual(),in.speech(),in.sound(),in.body()};
        Job job(opts,net,in.input());
        @try { job.process(); }
        @catch(NSException* e) { throw Invalid(utf8(e.reason)); }
        Index(in.database(),Index::Mode::Create).upsert(in.id(),job.data);
        return;
    }
    if(op=="delete") {
        Index(in.database(),Index::Mode::Update).erase(in.id());
        return;
    }
    Index index(in.database(),Index::Mode::Read);
    if(op=="read") index.read();
    else if(op=="list") index.list();
    else if(op=="search") index.search(in.ids(),net,in.phrase(),in.visual(),in.text(),in.sound(),in.threshold());
    else if(op=="sort") index.sort(in.ids(),in.sort_direction()=="desc");
    else throw Invalid("Unknown index operation.");
}

static int run(const cli_contract::Input& in,Network& net) {
    if(in.mcp()) {
        using cli_contract::mcp::Access;
        using cli_contract::mcp::Input;
        return cli_contract::mcp::serve(in.values,{
            {"upsert","Index one local file. Replaces any previous data for its ID.",Access::edit},
            {"delete","Remove an ID from the index without deleting the original file.",Access::edit},
            {"read","Read index statistics.",Access::read},
            {"list","List indexed file IDs.",Access::read,Input::records},
            {"search","Find indexed files matching a phrase.",Access::read,Input::records},
            {"sort","Order indexed photos by body pose.",Access::read,Input::records},
        });
    }
    try {
        execute(in,net);
        return 0;
    } catch(const OutputError&) { throw; }
    catch(const MissingIds& e) {
        emitError({{"id","missing-ids"},{"message",e.what()},{"ids",e.ids}});
        return 2;
    } catch(const Invalid& e) {
        emitError({{"id","invalid-input"},{"message",e.what()}});
        return 2;
    } catch(const std::exception& e) {
        emitError({{"id","runtime-error"},{"message",e.what()}});
        return 1;
    }
}
}

int main(int argc,char** argv) {
    signal(SIGPIPE,SIG_IGN);
    @autoreleasepool {
        try {
            gm::Network network;
            return cli_contract::run(argc,argv,[&](const cli_contract::Input& input) {
                return gm::run(input,network);
            });
        } catch(const gm::OutputError&) { return 1; }
    }
}
