#include "index.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <filesystem>
#include <fstream>

namespace gm {
namespace {
using Failure=std::runtime_error;
namespace fs=std::filesystem;
constexpr int dimensions[]={1024,768,512};
constexpr const char* spaces[]={"pe-l14-336-40c36ae8-rgb1","e5-base-v2-f52bf8ec-mean1","clap-unfused-c28f2883-slaney1"};
constexpr const char* schema=R"SQL(
    PRAGMA application_id=0x47524559;
    CREATE TABLE files(id TEXT PRIMARY KEY, width INTEGER NOT NULL, height INTEGER NOT NULL) WITHOUT ROWID;
    CREATE TABLE embeddings(
        file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        space TEXT NOT NULL, kind TEXT NOT NULL, vector BLOB NOT NULL
    );
    CREATE INDEX vectors_by_file ON embeddings(file_id,space);
    CREATE TABLE people(
        file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
        position INTEGER NOT NULL, box BLOB NOT NULL, joints BLOB NOT NULL,
        PRIMARY KEY(file_id,position)
    ) WITHOUT ROWID;
)SQL";

void check(sqlite3* db,int code) {
    if(code!=SQLITE_OK) throw Failure(string("Index: ")+sqlite3_errmsg(db));
}
void exec(sqlite3* db,const char* sql) {
    check(db,sqlite3_exec(db,sql,nullptr,nullptr,nullptr));
}

class Statement {
    sqlite3* db;
    std::unique_ptr<sqlite3_stmt,decltype(&sqlite3_finalize)> stmt{nullptr,sqlite3_finalize};
public:
    Statement(sqlite3* database,const string& sql):db(database) {
        sqlite3_stmt* s=nullptr;
        check(db,sqlite3_prepare_v2(db,sql.c_str(),-1,&s,nullptr));
        stmt.reset(s);
    }
    void bind(int i,string_view value) {
        check(db,sqlite3_bind_text(stmt.get(),i,value.data(),int(value.size()),SQLITE_TRANSIENT));
    }
    void bind(int i,int64_t value) {
        check(db,sqlite3_bind_int64(stmt.get(),i,value));
    }
    void blob(int i,const void* p,int bytes) {
        check(db,sqlite3_bind_blob(stmt.get(),i,p,bytes,SQLITE_TRANSIENT));
    }
    bool next() {
        int code=sqlite3_step(stmt.get());
        if(code==SQLITE_ROW) return true;
        if(code!=SQLITE_DONE) check(db,code);
        return false;
    }
    void write() {
        if(next()) throw Failure("Unexpected row in index update.");
        check(db,sqlite3_reset(stmt.get()));
    }
    bool isNull(int col) const { return sqlite3_column_type(stmt.get(),col)==SQLITE_NULL; }
    int64_t number(int col) const { return sqlite3_column_int64(stmt.get(),col); }
    string text(int col) const {
        auto p=sqlite3_column_text(stmt.get(),col);
        if(!p) throw Failure("Invalid text in index.");
        return string(reinterpret_cast<const char*>(p),sqlite3_column_bytes(stmt.get(),col));
    }
    void fetch(int col,void* destination,int length) const {
        auto data=sqlite3_column_blob(stmt.get(),col);
        if(!data || sqlite3_column_bytes(stmt.get(),col)!=length)
            throw Failure("Unexpected index record size.");
        std::memcpy(destination,data,length);
    }
};

int64_t scalar(sqlite3* db,const char* sql) {
    Statement stmt(db,sql);
    if(!stmt.next()) throw Failure("Missing index information.");
    return stmt.number(0);
}

Json emptyCounts() {
    return {{"visual",0},{"text",0},{"ocr",0},{"speech",0},{"sound",0},{"body",0}};
}

void normalize(Space space,Floats& values) {
    if(values.size()!=size_t(dimensions[int(space)])) throw Failure("Invalid vector dimension.");
    double norm=0;
    for(auto x:values) norm+=double(x)*x;
    if(!std::isfinite(norm) || norm<=0) throw Failure("Invalid encoder result.");
    const float scale=1/std::sqrt(norm);
    for(float& x:values) x*=scale;
}

double similarity(const Floats& query,const Statement& row) {
    __fp16 values[1024];
    row.fetch(1,values,int(query.size()*sizeof(__fp16)));
    double dot=0,norm=0;
    for(size_t i=0;i<query.size();++i) {
        float v=values[i];
        dot+=v*query[i];
        norm+=v*v;
    }
    if(norm<=0 || !std::isfinite(norm)) throw Failure("Invalid embedding in index.");
    return std::clamp(dot/std::sqrt(norm),-1.,1.);
}

using Match=std::pair<string,double>;
vector<Match> ranked(const std::map<string,double>& scores) {
    vector<Match> rows(scores.begin(),scores.end());
    std::sort(rows.begin(),rows.end(),[](const Match& a,const Match& b) {
        if(a.second==b.second) return a.first<b.first;
        return a.second>b.second;
    });
    return rows;
}
}

void Data::add(Space space,string_view source,Floats features) {
    normalize(space,features);
    string kind;
    if(space==Space::Visual) kind="visual";
    else if(space==Space::Sound) kind="sound";
    else if(source=="speech" || source=="ocr") kind=source;
    else kind="text";
    embeddings.push_back({space,kind,{features.begin(),features.end()}});
}

Index::Index(const string& file,Mode mode) {
    // SQLite's NOFOLLOW also rejects macOS directory aliases such as /tmp.
    // Resolve the directory only. Never follow a link at the database itself.
    const auto input=fs::absolute(file);
    path=fs::canonical(input.parent_path())/input.filename();
    const auto state=fs::symlink_status(path);
    const bool fresh=!fs::exists(state);
    if(file==":memory:" || (!fresh && !fs::is_regular_file(state)))
        throw Invalid("Expected a local SQLite file.");
    if(fresh && mode!=Mode::Create) throw Invalid("Index does not exist. Upsert a file first.");
    int flags=mode==Mode::Read?SQLITE_OPEN_READONLY:SQLITE_OPEN_READWRITE;
    if(fresh) flags|=SQLITE_OPEN_CREATE;
    sqlite3* conn=nullptr;
    auto code=sqlite3_open_v2(path.c_str(),&conn,flags|SQLITE_OPEN_NOFOLLOW,nullptr);
    db.reset(conn);
    check(conn,code);
    check(conn,sqlite3_busy_timeout(conn,5000));
    exec(conn,"PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON;");
    // Close rolls back any uncommitted changes, including failed full replacements.
    exec(conn,mode==Mode::Read?"BEGIN":"BEGIN IMMEDIATE");
    auto tag=scalar(conn,"PRAGMA application_id");
    if(fresh && tag==0 && !scalar(conn,"SELECT count(*) FROM sqlite_schema")) {
        exec(conn,schema);
    } else if(tag!=0x47524559) {
        throw Invalid("Expected a GreyMatter database.");
    }
}

void Index::upsert(const string& id,const Data& data) {
    auto conn=db.get();
    Statement file(conn,"INSERT OR REPLACE INTO files(id,width,height) VALUES(?,?,?)");
    file.bind(1,id);
    file.bind(2,data.pose.width);
    file.bind(3,data.pose.height);
    file.write();
    auto counts=emptyCounts();
    Statement insert(conn,"INSERT INTO embeddings(file_id,space,kind,vector) VALUES(?,?,?,?)");
    for(const auto& item:data.embeddings) {
        insert.bind(1,id);
        insert.bind(2,spaces[int(item.space)]);
        insert.bind(3,item.kind);
        insert.blob(4,item.values.data(),int(item.values.size()*sizeof(__fp16)));
        insert.write();
        counts[item.kind]=counts.at(item.kind).get<size_t>()+1;
    }
    Statement person(conn,"INSERT INTO people(file_id,position,box,joints) VALUES(?,?,?,?)");
    for(size_t i=0;i<data.pose.people.size();++i) {
        const auto& p=data.pose.people[i];
        person.bind(1,id);
        person.bind(2,i);
        person.blob(3,&p.box,sizeof(p.box));
        person.blob(4,p.joints.data(),sizeof(p.joints));
        person.write();
    }
    counts["body"]=data.pose.people.size();
    exec(conn,"COMMIT");
    emit({{"id",id},{"status","indexed"},{"counts",std::move(counts)}});
}

void Index::erase(const string& id) {
    Statement del(db.get(),"DELETE FROM files WHERE id=?");
    del.bind(1,id);
    del.write();
    if(!sqlite3_changes(db.get())) throw MissingIds({id});
    exec(db.get(),"COMMIT");
    emit({{"id",id},{"status","deleted"}});
}

void Index::read() {
    auto counts=emptyCounts();
    Statement stats(db.get(),"SELECT kind,count(*) FROM embeddings GROUP BY kind");
    while(stats.next()) counts.at(stats.text(0))=stats.number(1);
    counts["body"]=scalar(db.get(),"SELECT count(*) FROM people");
    emit({{"files",scalar(db.get(),"SELECT count(*) FROM files")},{"size_bytes",fs::file_size(path)},
          {"records",std::move(counts)}});
}

void Index::list() {
    Statement files(db.get(),"SELECT id FROM files ORDER BY id");
    while(files.next()) emit({{"id",files.text(0)}});
}

// A temporary primary key table keeps large selections out of argv and avoids
// SQLite's bind-variable limit. It is discarded when this connection closes.
string Index::selection(const string& ids) {
    if(ids=="all") return {};
    if(!fs::is_regular_file(ids)) throw Invalid("--ids requires all or a JSON file.");
    std::ifstream stream(ids,std::ios::binary);
    if(!stream) throw Invalid("Cannot read the ID file.");
    auto items=Json::parse(stream,nullptr,false);
    if(!items.is_array() || stream.bad()) throw Invalid("Expected a JSON array of file IDs.");
    exec(db.get(),"CREATE TEMP TABLE selected (id TEXT PRIMARY KEY) WITHOUT ROWID");
    Statement insert(db.get(),"INSERT OR IGNORE INTO selected VALUES(?)");
    for(const auto& value:items) {
        if(!value.is_string()) throw Invalid("Expected string IDs.");
        const auto& id=value.get_ref<const string&>();
        if(id.empty() || id.size()>512 || id.find('\0')!=string::npos)
            throw Invalid("File IDs must be 1 to 512 bytes and contain no NUL.");
        insert.bind(1,id);
        insert.write();
        if(!sqlite3_changes(db.get())) throw Invalid("Duplicate file ID: "+id);
    }
    Statement absent(db.get(),"SELECT id FROM selected WHERE NOT EXISTS (SELECT 1 FROM files WHERE files.id=selected.id)");
    vector<string> missing;
    while(absent.next()) missing.push_back(absent.text(0));
    if(!missing.empty()) throw MissingIds(std::move(missing));
    return " IN (SELECT id FROM selected)";
}

void Index::search(const string& ids,Network& network,const string& phrase,
                   bool visual,bool text,bool sound,double threshold) {
    if(!visual && !text && !sound) throw Invalid("Select at least one search space.");
    if(phrase.size()>16384) throw Invalid("Search phrase exceeds 16 KiB.");
    const auto subset=selection(ids);
    std::map<string,double> combined;
    const bool enabled[]={visual,text,sound};
    const int count=visual+text+sound;
    for(int s=0;s<3;++s) {
        if(!enabled[s]) continue;
        auto space=Space(s);
        auto q=network.words(space,tokenize(phrase,space));
        normalize(space,q);
        string sql="SELECT file_id,vector FROM embeddings WHERE space=?";
        if(!subset.empty()) sql+=" AND file_id"+subset;
        Statement rows(db.get(),sql);
        rows.bind(1,spaces[s]);
        std::map<string,double> best;
        while(rows.next()) {
            double score=similarity(q,rows);
            if(score<threshold) continue;
            auto& previous=best[rows.text(0)];
            previous=std::max(previous,score);
        }
        if(count==1) {
            combined=std::move(best);
            break;
        }
        // Fuse ranks, not incomparable similarities from different encoders.
        const auto matches=ranked(best);
        size_t rank=0;
        for(size_t i=0;i<matches.size();++i) {
            if(!i || matches[i].second!=matches[i-1].second) rank=i+1;
            combined[matches[i].first]+=1./(60+rank);
        }
    }
    exec(db.get(),"COMMIT");
    for(const auto& [id,score]:ranked(combined)) emit({{"id",id},{"score",score}});
}

void Index::sort(const string& ids,bool descending) {
    const auto subset=selection(ids);
    string sql="SELECT f.id,f.width,f.height,p.position,p.box,p.joints FROM files f "
               "LEFT JOIN people p ON p.file_id=f.id";
    if(!subset.empty()) sql+=" WHERE f.id"+subset;
    Statement rows(db.get(),sql+" ORDER BY f.id,p.position");
    vector<std::pair<string,Pose>> images;
    while(rows.next()) {
        auto id=rows.text(0);
        if(images.empty() || images.back().first!=id)
            images.emplace_back(id,Pose{int(rows.number(1)),int(rows.number(2)),{}});
        auto& pose=images.back().second;
        if(rows.isNull(3)) continue;
        Person p{};
        rows.fetch(4,&p.box,sizeof(p.box));
        rows.fetch(5,p.joints.data(),sizeof(p.joints));
        pose.people.push_back(p);
    }
    exec(db.get(),"COMMIT");
    size_t position=0;
    for(const auto& id:orderPoses(std::move(images),descending))
        emit({{"id",id},{"order",++position}});
}
}
