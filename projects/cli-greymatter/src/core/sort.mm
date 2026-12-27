#include "pose.hpp"
#define ACCELERATE_NEW_LAPACK
#include <Accelerate/Accelerate.h>
#import <Foundation/Foundation.h>
#include <algorithm>
#include <cmath>
#include <numeric>

namespace gm {
namespace {
using Sequence=vector<int>;
using Row=vector<double>;
using Matrix=vector<Row>;
struct Point {
    double x,y;
    Point operator-(Point b) const { return {x-b.x,y-b.y}; }
    Point operator+(Point b) const { return {x+b.x,y+b.y}; }
    Point operator/(double s) const { return {x/s,y/s}; }
    double length() const { return std::sqrt(x*x+y*y); }
};

constexpr int edges[][2]={{5,7},{7,9},{6,8},{8,10},{11,13},{13,15},{12,14},{14,16},
                          {5,11},{6,12},{5,6},{11,12},{17,18},{17,0}};

struct Features {
    Point pos[19],direction[14],face;
    double c[19],confidence[14],frame[8],upright;
    explicit Features(const Pose& pose,const Person& person) {
        auto box=person.box;
        double w=pose.width,h=pose.height,dx=box.right-box.left,dy=box.bottom-box.top;
        if(!(w>0 && h>0 && box.left>=0 && box.top>=0 && box.right<=w && box.bottom<=h && dx>0 && dy>0))
            throw Invalid("Invalid person bounds in the index.");
        Point center{(box.left+box.right)*.5,(box.top+box.bottom)*.5};
        double scale=std::max({dx,dy,1.});
        for(int i=0;i<17;++i) {
            auto p=person.joints[i];
            if(!std::isfinite(p.x) || !std::isfinite(p.y) || !(p.score>=0 && p.score<=1))
                throw Invalid("Invalid body landmark in the index.");
            pos[i]=(Point{p.x,p.y}-center)/scale;
            c[i]=std::clamp((p.score-.17)/.40,0.,1.);
        }
        // The two midpoints exist only while sorting. Retain handedness and angle.
        pos[17]=(pos[5]+pos[6])/2; c[17]=std::min(c[5],c[6]);
        pos[18]=(pos[11]+pos[12])/2; c[18]=std::min(c[11],c[12]);
        for(int i=0;i<14;++i) {
            auto [a,b]=edges[i];
            auto v=pos[b]-pos[a];
            double length=v.length();
            direction[i]=v/std::max(length,.026);
            confidence[i]=std::min(c[a],c[b])*std::min(length/.06,1.);
        }
        face=(pos[0]-(pos[1]+pos[2])/2)/std::max((pos[1]-pos[2]).length(),.04);
        face={std::clamp(face.x,-1.,1.),std::clamp(face.y,-1.,1.)};
        frame[0]=dx/w; frame[1]=dy/h; frame[2]=center.x/w; frame[3]=center.y/h;
        frame[4]=std::log(dx/dy); frame[5]=std::log(w/h);
        frame[6]=(pos[5]-pos[6]).length()*scale/std::max(w,h);
        frame[7]=(pos[17]-pos[18]).length()*scale/std::max(w,h);
        upright=frame[1]-.3*std::abs(frame[4]+.75);
        for(int i:{4,5,6,7,12}) upright+=direction[i].y*confidence[i];
    }
};

struct Weighted {
    double total=0,support=0;
    void add(double weight,double distance) {
        total+=weight*std::min(distance,1.);
        support+=weight;
    }
    double mean() const { return total/std::max(.001,support); }
};

// Poser V3 geometry. Compare only jointly visible points and use longer
// spans to distinguish extended limbs from bent limbs across different crops.
double distance(const Features& a,const Features& b) {
    constexpr double joints[]={1,.25,.25,.25,.25,1,1,1.3,1.3,1.7,1.7,1,1,1.4,1.4,1.5,1.5,1,1};
    constexpr double limbs[]={1,1,1,1,1.2,1.2,1.2,1.2,1,1,.85,.8,2,1};
    constexpr double directions[]={.6,.6,.6,.6,1.6,1.3,1.6,1.3,1,1,.6,.5,2.5,1};
    constexpr double framing[]={1.05,1.1,.55,.58,.36,.16,1.1,1.2};
    struct Span {int i,j;double weight;};
    constexpr Span spans[]={{5,9,.8},{6,10,.8},{11,15,1.35},{12,16,1.35},{5,13,1},{6,14,1},
                            {11,9,.5},{12,10,.5},{17,18,1.6},{17,0,.7},{13,14,.7},{15,16,.7}};
    Weighted joint,limb,posture;
    double visible=0,frame=0,facing=0,view=0;
    for(int i=0;i<19;++i) {
        joint.add(std::min(a.c[i],b.c[i])*joints[i],(a.pos[i]-b.pos[i]).length()/.42);
        visible+=std::abs(a.c[i]-b.c[i])/19;
    }
    for(int i=0;i<14;++i) {
        double support=std::min(a.confidence[i],b.confidence[i]);
        double diff=(a.direction[i]-b.direction[i]).length();
        limb.add(support*limbs[i],diff/1.65);
        posture.add(support*directions[i],diff/1.75);
    }
    for(auto [i,j,weight]:spans) {
        double support=weight*std::min({a.c[i],a.c[j],b.c[i],b.c[j]});
        posture.add(support,((a.pos[i]-a.pos[j])-(b.pos[i]-b.pos[j])).length()/.52);
    }
    auto square=[](double x){return x*x;};
    for(int i=0;i<8;++i) frame+=square((a.frame[i]-b.frame[i])*framing[i]);
    view=square((a.frame[0]-b.frame[0])*.52)+square((a.frame[1]-b.frame[1])*.6)+
         square((a.frame[4]-b.frame[4])*.26);
    for(int i:{10,11})
        facing+=.25*std::abs(a.direction[i].x*a.confidence[i]-b.direction[i].x*b.confidence[i]);
    double face=(a.face-b.face).length()*std::min({a.c[0],a.c[1],a.c[2],b.c[0],b.c[1],b.c[2]});
    double base=.33*joint.mean()+.32*limb.mean()+.16*visible+.23*std::min(std::sqrt(frame),1.5)
               +.06*std::min(face,1.)+.10*facing;
    if(base<1e-10) return 0;
    return .78*base+.19*(posture.total+.35)/(posture.support+1)+.045*visible+
           .0275*std::min(std::sqrt(view),1.);
}

// Combine pairwise distance with the cosine distance between local neighborhoods.
vector<double> affinityDistance(const Matrix& d) {
    size_t n=d.size(),k=std::min<size_t>(8,n-1);
    Row scale(n),near(n*n),gaps(n*n);
    for(size_t i=0;i<n;++i) {
        auto row=d[i];
        std::nth_element(row.begin(),row.begin()+k,row.end());
        scale[i]=std::max(row[k],.045);
    }
    for(size_t i=0;i<n;++i) {
        double norm=0;
        for(size_t j=0;j<n;++j) {
            double value=std::exp(-2.6*d[i][j]*d[i][j]/(scale[i]*scale[j]));
            near[i*n+j]=value;
            norm+=value*value;
        }
        norm=1/std::sqrt(norm);
        for(size_t j=0;j<n;++j) near[i*n+j]*=norm;
    }
    cblas_dsyrk(CblasRowMajor,CblasUpper,CblasNoTrans,int(n),int(n),1,near.data(),int(n),
                0,gaps.data(),int(n));
    for(size_t i=0;i<n;++i) for(size_t j=i+1;j<n;++j)
        gaps[j*n+i]=gaps[i*n+j]=.78*d[i][j]+.22*std::max(0.,1-gaps[i*n+j]);
    return gaps;
}

using Merges=vector<std::pair<int,int>>;
// Average linkage via reciprocal nearest neighbors. Reuse one matrix slot
// per merge and record the two child slots for optimal leaf ordering.
Merges linkage(const Matrix& d) {
    size_t n=d.size();
    auto gap=affinityDistance(d);
    Sequence count(n,1),chain;
    Merges merges;
    while(merges.size()<n-1) {
        if(chain.empty()) {
            int start=0;
            while(!count[start]) ++start;
            chain.push_back(start);
        }
        int a=chain.back(),prev=chain.size()>1?chain[chain.size()-2]:-1;
        int b=prev;
        for(int j=0;j<int(n);++j)
            if(j!=a && count[j] && (b<0 || gap[a*n+j]<gap[a*n+b])) b=j;
        if(b!=prev) {chain.push_back(b);continue;}
        chain.resize(chain.size()-2);
        if(b<a) std::swap(a,b);
        for(int i=0;i<int(n);++i) if(count[i] && i!=a && i!=b)
            gap[i*n+a]=gap[a*n+i]=(gap[i*n+a]*count[a]+gap[i*n+b]*count[b])/(count[a]+count[b]);
        count[a]+=count[b]; count[b]=0;
        merges.emplace_back(a,b);
    }
    return merges;
}

struct Cluster {
    Sequence leaves;
    size_t split=0;
    std::span<const int> opposite(size_t i) const {
        std::span<const int> items(leaves);
        if(leaves.size()==1) return items;
        return i<split ? items.subspan(split) : items.first(split);
    }
};

// For each possible pair of endpoints retain the least-cost concatenation
// of the two child paths. Every pair belongs to exactly one split in the tree.
Sequence initialTree(const Matrix& d) {
    auto merges=linkage(d);
    const int n=d.size();
    Matrix cost(n,Row(n));
    vector<Sequence> link(n,Sequence(n,-1));
    vector<Cluster> clusters(n);
    for(int i=0;i<n;++i) clusters[i].leaves.push_back(i);
    Row partial(n);
    Sequence first(n);
    int from=0,to=0;
    for(auto [left,right]:merges) {
        auto& a=clusters[left];
        auto& b=clusters[right];
        double optimum=INFINITY;
        for(size_t i=0;i<a.leaves.size();++i) {
            const int u=a.leaves[i];
            for(int y:b.leaves) {
                partial[y]=INFINITY;
                for(int x:a.opposite(i)) {
                    double value=cost[u][x]+d[x][y];
                    if(value<partial[y]) {partial[y]=value;first[y]=x;}
                }
            }
            for(size_t j=0;j<b.leaves.size();++j) {
                const int v=b.leaves[j];
                double best=INFINITY;
                for(int y:b.opposite(j)) {
                    double value=partial[y]+cost[v][y];
                    if(value<best) {
                        best=value;
                        link[u][v]=first[y];
                        link[v][u]=y;
                    }
                }
                cost[u][v]=cost[v][u]=best;
                if(best<optimum) {optimum=best;from=u;to=v;}
            }
        }
        a.split=a.leaves.size();
        a.leaves.insert(a.leaves.end(),b.leaves.begin(),b.leaves.end());
        b=Cluster{};
    }
    Sequence result;
    Merges stack{{from,to}};
    while(!stack.empty()) {
        auto [a,b]=stack.back(); stack.pop_back();
        if(a==b) result.push_back(a);
        else {
            stack.emplace_back(link[b][a],b);
            stack.emplace_back(a,link[a][b]);
        }
    }
    return result;
}

// Move intact runs of nearby poses. The sparse graph represents the twelve
// nearest neighbors in each direction, with reciprocal edges combined.
void refine(Sequence& path,const Matrix& d) {
    const int n=path.size(),k=std::min(n-1,12);
    if(n<4) return;
    vector<std::map<int,double>> neighbors(n);
    Row logs(n+1);
    Sequence rank(n),position(n);
    for(int i=0;i<=n;++i) logs[i]=std::log1p(i);
    for(int i=0;i<n;++i) {
        std::iota(rank.begin(),rank.end(),0);
        std::partial_sort(rank.begin(),rank.begin()+k,rank.end(),[&](int a,int b) {
            if(a==b) return false;
            if(a==i || b==i) return b==i;
            return d[i][a]==d[i][b] ? a<b : d[i][a]<d[i][b];
        });
        for(int j=0;j<k;++j) {
            double weight=.5/std::pow(j+1,.88);
            neighbors[i][rank[j]]+=weight;
            neighbors[rank[j]][i]+=weight;
        }
    }
    auto locate=[&] {for(int i=0;i<n;++i) position[path[i]]=i;};
    locate();
    Sequence rest,where(n);
    for(int sweep=0;sweep<6;++sweep) {
        bool changed=false;
        for(int size:{12,6,3,1}) {
            if(size>=n) continue;
            auto snapshot=path;
            const int m=n-size;
            Row delta(m+1),cost(m+1),extra(m+1);
            for(int start=sweep*5%size;start+size<=n;start+=size) {
                auto block=std::span(snapshot).subspan(start,size);
                const int old=position[block.front()];
                if(old+size>n || !std::equal(block.begin(),block.end(),path.begin()+old)) continue;
                rest.assign(path.begin(),path.begin()+old);
                rest.insert(rest.end(),path.begin()+old+size,path.end());
                for(int i=0;i<m;++i) where[rest[i]]=i;
                for(int node:block) where[node]=-1;
                std::fill(delta.begin(),delta.end(),0);
                for(int i=0;i<m;++i) for(auto [other,w]:neighbors[rest[i]]) {
                    int j=where[other];
                    if(j<=i) continue;
                    double change=w*(logs[j-i+size]-logs[j-i]);
                    delta[i+1]+=change;
                    delta[j+1]-=change;
                }
                std::partial_sum(delta.begin(),delta.end(),cost.begin());
                for(int i=1;i<m;++i) cost[i]-=4*d[rest[i-1]][rest[i]];
                double original=0,best=0;
                bool flip=false;
                int insert=old;
                for(int rev=0;rev<(size==1?1:2);++rev) {
                    auto item=[&](int offset){return block[rev?size-offset-1:offset];};
                    extra=cost;
                    for(int i=0;i<m;++i) {
                        extra[i+1]+=4*d[rest[i]][item(0)];
                        extra[i]+=4*d[rest[i]][item(size-1)];
                    }
                    for(int offset=0;offset<size;++offset) for(auto [other,w]:neighbors[item(offset)]) {
                        int p=where[other];
                        if(p<0) continue;
                        for(int j=0;j<=p;++j) extra[j]+=logs[p-j+size-offset]*w;
                        for(int j=p+1;j<=m;++j) extra[j]+=logs[j-p+offset]*w;
                    }
                    if(!rev) original=extra[old];
                    int j=std::min_element(extra.begin(),extra.end())-extra.begin();
                    if(extra[j]-original<best-1e-8) {
                        best=extra[j]-original;
                        insert=j;
                        flip=rev;
                    }
                }
                if(best<0) {
                    if(flip) std::reverse(block.begin(),block.end());
                    path=rest;
                    path.insert(path.begin()+insert,block.begin(),block.end());
                    locate();
                    changed=true;
                }
            }
        }
        if(!changed) break;
    }
}

using Group=vector<vector<Features>>;
Sequence sequence(const Group& group) {
    const size_t n=group.size();
    if(n==1) return {0};
    if(n==2) return {0,1};
    // Exact V3 clustering needs three square matrices at its peak. Reject
    // impossible requests before macOS starts paging the whole machine.
    const auto ram=[NSProcessInfo processInfo].physicalMemory;
    if(n>ram/(3*sizeof(double))/n)
        throw Invalid("This pose group exceeds physical memory. Select fewer IDs with --ids.");
    Matrix d(n,Row(n));
    Row upright(n);
    const size_t people=group.front().size();
    for(size_t i=0;i<n;++i) {
        for(const auto& f:group[i]) upright[i]+=f.upright;
        for(size_t j=0;j<i;++j) {
            double total=0;
            for(size_t k=0;k<people;++k) total+=distance(group[i][k],group[j][k]);
            d[i][j]=d[j][i]=total/people;
        }
    }
    auto path=initialTree(d);
    refine(path,d);
    if(upright[path.back()]>upright[path.front()]) std::reverse(path.begin(),path.end());
    return path;
}

bool reliable(const Person& person) {
    int good=0;
    double confidence=0;
    for(int k=5;k<17;++k) {
        auto score=person.joints[k].score;
        confidence+=score;
        good+=score>.30f;
    }
    return good>=5 && confidence/12>=.22;
}
}

vector<string> orderPoses(vector<std::pair<string,Pose>> images,bool descending) {
    std::map<size_t,vector<size_t>> groups;
    vector<string> result,uncertain;
    for(size_t i=0;i<images.size();++i) {
        auto& [id,pose]=images[i];
        if(pose.people.empty() || !std::all_of(pose.people.begin(),pose.people.end(),reliable))
            uncertain.push_back(id);
        else groups[pose.people.size()].push_back(i);
    }
    for(const auto& [count,indices]:groups) {
        Group group(indices.size());
        for(size_t i=0;i<indices.size();++i) {
            auto& pose=images[indices[i]].second;
            for(const auto& p:pose.people) group[i].emplace_back(pose,p);
        }
        for(int i:sequence(group)) result.push_back(images[indices[i]].first);
    }
    if(descending) std::reverse(result.begin(),result.end());
    result.insert(result.end(),uncertain.begin(),uncertain.end());
    return result;
}
}
