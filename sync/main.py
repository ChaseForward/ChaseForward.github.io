#!/usr/bin/env python3
"""
Hexo → 多平台同步模块
自动将新文章同步到 百家号、微信公众号、知乎、小红书
"""
import yaml
import os
import re
import sys
from pathlib import Path

# 博客 source/_posts 目录
POSTS_DIR = Path(__file__).parent.parent / "source" / "_posts"

# 支持的平台
PLATFORMS = {
    "baijiahao": "百家号",
    "wechat": "微信公众号",
    "zhihu": "知乎",
    "xiaohongshu": "小红书",
}


def parse_frontmatter(filepath: Path) -> dict:
    """解析 Hexo Markdown 文件的 YAML frontmatter"""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    if not content.startswith("---"):
        return {"title": filepath.stem, "raw": content}

    # 提取 frontmatter
    parts = content.split("---", 2)
    if len(parts) < 3:
        return {"title": filepath.stem, "raw": content}

    try:
        meta = yaml.safe_load(parts[1])
    except yaml.YAMLError:
        meta = {"title": filepath.stem}

    body = parts[2].strip()
    meta["raw_body"] = body
    meta["body_plain"] = strip_markdown(body)
    meta["filepath"] = str(filepath)
    return meta


def strip_markdown(text: str) -> str:
    """将 Markdown 转为纯文本（简化版）"""
    # 去掉代码块
    text = re.sub(r"```[\s\S]*?```", "[代码块]", text)
    # 去掉行内代码
    text = re.sub(r"`([^`]+)`", r"\1", text)
    # 去掉链接，保留文字
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    # 去掉图片
    text = re.sub(r"!\[([^\]]*)\]\([^)]+\)", r"\1", text)
    # 去掉标题 # 标记
    text = re.sub(r"^#{1,6}\s+", "", text, flags=re.MULTILINE)
    # 去掉加粗和斜体
    text = re.sub(r"\*{1,3}([^*]+)\*{1,3}", r"\1", text)
    # 去掉列表标记
    text = re.sub(r"^[-*+]\s+", "", text, flags=re.MULTILINE)
    # 去掉多余换行
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def sync_to_baijiahao(post: dict, api_config: dict) -> dict:
    """
    同步到百家号
    API 文档: https://baijiahao.baidu.com/docs
    需要: app_id, app_token
    """
    try:
        import requests
    except ImportError:
        return {"platform": "百家号", "status": "skip", "reason": "缺少 requests 库"}

    if not api_config.get("app_id") or not api_config.get("app_token"):
        return {"platform": "百家号", "status": "skip", "reason": "未配置 API 凭证"}

    # 获取分类 ID（从文章 tags 匹配）
    tags = post.get("tags", [])
    categories = post.get("categories", [])

    # 百家号 API 发布接口
    api_url = "https://baijiahao.baidu.com/developer/api/article/create"
    headers = {
        "Content-Type": "application/json",
    }
    payload = {
        "app_id": api_config["app_id"],
        "app_token": api_config["app_token"],
        "title": post.get("title", "未命名"),
        "content": post.get("body_plain", ""),
        "tags": ",".join(tags) if isinstance(tags, list) else str(tags),
        "category": categories[0] if categories else "科技",
    }

    try:
        resp = requests.post(api_url, json=payload, headers=headers, timeout=30)
        result = resp.json()
        return {
            "platform": "百家号",
            "status": "success" if result.get("code") == 0 else "fail",
            "response": result,
        }
    except Exception as e:
        return {"platform": "百家号", "status": "error", "reason": str(e)}


def sync_to_wechat(post: dict, api_config: dict) -> dict:
    """
    同步到微信公众号
    API 文档: https://developers.weixin.qq.com/doc/offiaccount/
    需要: appid, appsecret（需认证的公众号）
    """
    try:
        import requests
    except ImportError:
        return {"platform": "微信公众号", "status": "skip", "reason": "缺少 requests 库"}

    if not api_config.get("appid") or not api_config.get("appsecret"):
        return {"platform": "微信公众号", "status": "skip", "reason": "未配置 API 凭证"}

    # Step 1: 获取 access_token
    token_url = "https://api.weixin.qq.com/cgi-bin/token"
    params = {
        "grant_type": "client_credential",
        "appid": api_config["appid"],
        "secret": api_config["appsecret"],
    }
    try:
        token_resp = requests.get(token_url, params=params, timeout=10)
        token_data = token_resp.json()
        access_token = token_data.get("access_token")
        if not access_token:
            return {"platform": "微信公众号", "status": "fail", "reason": token_data}
    except Exception as e:
        return {"platform": "微信公众号", "status": "error", "reason": str(e)}

    # Step 2: 创建草稿
    draft_url = f"https://api.weixin.qq.com/cgi-bin/draft/add?access_token={access_token}"

    # 将 Markdown 转为微信支持的 HTML
    content_html = markdown_to_wechat_html(post.get("raw_body", ""))
    draft_data = {
        "articles": [
            {
                "title": post.get("title", "未命名"),
                "content": content_html,
                "digest": post.get("body_plain", "")[:100],
                "author": post.get("author", "Chase"),
                "content_source_url": f"https://chaseforward.github.io{post.get('url', '')}",
            }
        ]
    }

    try:
        resp = requests.post(draft_url, json=draft_data, timeout=30)
        result = resp.json()
        return {
            "platform": "微信公众号",
            "status": "success" if result.get("errcode") == 0 else "fail",
            "response": result,
        }
    except Exception as e:
        return {"platform": "微信公众号", "status": "error", "reason": str(e)}


def markdown_to_wechat_html(md_text: str) -> str:
    """将 Markdown 转为微信公众号兼容的 HTML"""
    if not md_text:
        return ""

    try:
        import markdown
        html = markdown.markdown(md_text, extensions=["fenced_code", "tables"])
    except ImportError:
        # 简单替换
        html = md_text
        html = re.sub(r"```([\s\S]*?)```", r"<pre><code>\1</code></pre>", html)
        html = re.sub(r"`([^`]+)`", r"<code>\1</code>", html)
        html = re.sub(
            r"!\[([^\]]*)\]\(([^)]+)\)", r'<img src="\2" alt="\1">', html
        )
        html = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', html)
        html = re.sub(r"^###\s+(.+)$", r"<h3>\1</h3>", html, flags=re.MULTILINE)
        html = re.sub(r"^##\s+(.+)$", r"<h2>\1</h2>", html, flags=re.MULTILINE)
        html = re.sub(r"^#\s+(.+)$", r"<h1>\1</h1>", html, flags=re.MULTILINE)
        html = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", html)
        html = re.sub(r"\n\n", "<br><br>", html)

    return html


def sync_to_zhihu(post: dict, api_config: dict) -> dict:
    """
    同步到知乎（浏览器自动化方案）
    无官方 API，使用 Playwright 模拟浏览器操作
    需要配置 cookies（手动登录后导出）
    """
    return {
        "platform": "知乎",
        "status": "skip",
        "reason": "知乎无官方 API，需使用浏览器自动化。详见 sync/platforms/zhihu.py",
    }


def sync_to_xiaohongshu(post: dict, api_config: dict) -> dict:
    """
    同步到小红书（浏览器自动化方案）
    无官方 API，使用 Playwright 模拟操作
    注意：小红书反爬很严格，自动化容易失败
    """
    return {
        "platform": "小红书",
        "status": "skip",
        "reason": "小红书无官方 API，需使用浏览器自动化。详见 sync/platforms/xiaohongshu.py",
    }


# ============== 主入口 ==============

def load_config():
    """加载平台配置（文件 + 环境变量）"""
    config = {}

    # 尝试加载 config.yml
    config_path = Path(__file__).parent / "config.yml"
    if config_path.exists():
        with open(config_path, "r", encoding="utf-8") as f:
            config = yaml.safe_load(f) or {}

    # 合并环境变量（GitHub Actions Secrets 优先）
    env_mapping = {
        "baijiahao": {
            "app_id": "BAIJIAHAO_APP_ID",
            "app_token": "BAIJIAHAO_APP_TOKEN",
        },
        "wechat": {
            "appid": "WECHAT_APPID",
            "appsecret": "WECHAT_APPSECRET",
        },
    }

    for platform, env_vars in env_mapping.items():
        if platform not in config:
            config[platform] = {}
        for key, env_name in env_vars.items():
            env_val = os.environ.get(env_name, "")
            if env_val:
                config[platform][key] = env_val
                config[platform]["enabled"] = True

    return config


def main(changed_files: list[str] = None):
    """主函数：检测新文章并同步"""
    config = load_config()

    if changed_files is None:
        # 本地运行：同步所有文章
        posts = sorted(POSTS_DIR.glob("*.md"))
        if len(posts) > 1:
            posts = [posts[-1]]  # 只处理最新的一篇
    else:
        # CI 运行：只处理变更的文章
        posts = []
        for f in changed_files:
            if f.startswith("source/_posts/") and f.endswith(".md"):
                path = Path(__file__).parent.parent / f
                if path.exists():
                    posts.append(path)

    if not posts:
        print("📭 没有需要同步的文章")
        return

    # 同步到各平台
    sync_map = {
        "baijiahao": sync_to_baijiahao,
        "wechat": sync_to_wechat,
        "zhihu": sync_to_zhihu,
        "xiaohongshu": sync_to_xiaohongshu,
    }

    for post_file in posts:
        post = parse_frontmatter(post_file)
        print(f"\n📄 正在同步: {post.get('title', '未命名')}")
        print("-" * 50)

        for platform_key, sync_func in sync_map.items():
            platform_config = config.get(platform_key, {})
            if not platform_config.get("enabled", False):
                print(f"  ⏭ {PLATFORMS[platform_key]}: 未启用")
                continue

            result = sync_func(post, platform_config)
            status_icon = {"success": "✅", "fail": "❌", "skip": "⏭", "error": "⚠️"}.get(
                result.get("status"), "❓"
            )
            print(f"  {status_icon} {PLATFORMS[platform_key]}: {result.get('status')}")
            if result.get("reason"):
                print(f"     → {result['reason']}")


if __name__ == "__main__":
    # 从命令行参数获取变更文件列表
    files = sys.argv[1:] if len(sys.argv) > 1 else None
    main(files)
