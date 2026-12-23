#include "native_syntax.hpp"
#include <clang/AST/RecursiveASTVisitor.h>
#include <clang/Frontend/ASTUnit.h>
#include <clang/Tooling/Tooling.h>
#include <clang/Lex/PreprocessingRecord.h>
#include <filesystem>
#include <set>

namespace {
class Inspector : public clang::RecursiveASTVisitor<Inspector> {
    clang::SourceManager &sm;
    Syntax &result;

  public:
    Inspector(clang::SourceManager &sm, Syntax &result) : sm(sm), result(result) {}
    void record(clang::SourceLocation loc) {
        auto site = sm.getExpansionLoc(loc);
        if (!sm.isWrittenInMainFile(site))
            return;
        int line = sm.getSpellingLineNumber(site);
        if (!result.objc || line < result.objc)
            result.objc = line;
    }
    bool VisitStmt(clang::Stmt *s) {
        if (llvm::StringRef(s->getStmtClassName()).starts_with("ObjC"))
            record(s->getBeginLoc());
        return true;
    }
    bool VisitDecl(clang::Decl *d) {
        if (llvm::StringRef(d->getDeclKindName()).starts_with("ObjC"))
            record(d->getLocation());
        return true;
    }
};

bool framework(const std::string &name) {
    static const auto names = [] {
        std::set<std::string> found;
        for (const auto &item : std::filesystem::directory_iterator("/System/Library/Frameworks"))
            if (item.path().extension() == ".framework")
                found.insert(item.path().stem());
        return found;
    }();
    return names.contains(name);
}
}

Syntax inspectSyntax(const std::string &path, const std::string &source) {
    using namespace clang;
    IgnoringDiagConsumer diagnostics;
    // Resolve syntax in the main file without importing the project's build environment.
    auto unit =
        tooling::buildASTFromCodeWithArgs(source,
                                          {"-x", "objective-c++", "-std=c++20", "-nostdinc",
                                           "-ferror-limit=0", "-Xclang", "-detailed-preprocessing-record"},
                                          path, "clang-tool", std::make_shared<PCHContainerOperations>(),
                                          tooling::getClangStripDependencyFileAdjuster(), {}, &diagnostics,
                                          llvm::makeIntrusiveRefCnt<llvm::vfs::InMemoryFileSystem>());
    if (!unit)
        throw std::runtime_error("Clang could not parse " + path);
    auto &sm = unit->getSourceManager();
    Syntax result;
    Inspector visitor(sm, result);
    visitor.TraverseDecl(unit->getASTContext().getTranslationUnitDecl());
    auto &pp = unit->getPreprocessor();
    if (auto *record = pp.getPreprocessingRecord()) {
        for (auto *entry : *record) {
            auto *include = llvm::dyn_cast<InclusionDirective>(entry);
            if (!include)
                continue;
            auto name = include->getFileName().split('/').first.str();
            if (framework(name)) {
                result.framework = name;
                result.frameworkLine = sm.getSpellingLineNumber(include->getSourceRange().getBegin());
                break;
            }
        }
    }
    // Clang may omit message expressions with unknown receivers when SDK headers are absent.
    auto id = sm.getMainFileID();
    Lexer lexer(id, sm.getBufferOrFake(id), sm, unit->getLangOpts());
    Token a, b, c, t;
    a.startToken();
    b.startToken();
    c.startToken();
    while (true) {
        lexer.LexFromRawLexer(t);
        if (t.is(tok::eof))
            break;
        if (t.is(tok::at))
            visitor.record(t.getLocation());
        if (a.is(tok::l_square) && b.is(tok::raw_identifier) && c.is(tok::raw_identifier) &&
            t.isOneOf(tok::r_square, tok::colon))
            visitor.record(a.getLocation());
        if (b.is(tok::at) && c.is(tok::raw_identifier) && c.getRawIdentifier() == "import" &&
            t.is(tok::raw_identifier) && framework(t.getRawIdentifier().str())) {
            result.framework = t.getRawIdentifier().str();
            result.frameworkLine = sm.getSpellingLineNumber(t.getLocation());
        }
        a = b;
        b = c;
        c = t;
    }
    return result;
}
