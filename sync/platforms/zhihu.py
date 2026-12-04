"""
知乎文章发布 - Playwright 浏览器自动化
使用前提：首次运行时手动扫码登录，cookies 会被保存用于后续自动发布

用法:
  python zhihu.py --headless --post "文章标题" "文章内容"
"""
import json
import os
import time
from pathlib import Path

# cookies 文件路径
COOKIES_FILE = Path(__file__).parent.parent / "zhihu_cookies.json"

ZHIHU_CREATOR_URL = "https://zhuanlan.zhihu.com/write"
ZHIHU_DOMAIN = ".zhihu.com"


class ZhihuPublisher:
    """知乎发布器"""

    def __init__(self, headless: bool = True):
        self.headless = headless
        self.browser = None
        self.page = None

    def _ensure_playwright(self):
        """延迟导入 Playwright"""
        try:
            from playwright.sync_api import sync_playwright

            return sync_playwright
        except ImportError:
            print("❌ 需要安装 Playwright:")
            print("   pip install playwright")
            print("   playwright install chromium")
            raise SystemExit(1)

    def login_and_save_cookies(self):
        """
        手动登录并保存 cookies
        运行后会打开浏览器，请手动扫码登录，登录完成后自动保存 cookies
        """
        playwright_sync = self._ensure_playwright()

        with playwright_sync() as p:
            browser = p.chromium.launch(headless=False)
            page = browser.new_page()
            page.goto("https://www.zhihu.com/signin")
            print("📱 请在浏览器中扫码登录知乎...")
            print("⏳ 等待登录完成（最多 5 分钟）...")

            # 等待跳转到首页
            page.wait_for_url("https://www.zhihu.com", timeout=300000)
            print("✅ 登录成功！正在保存 cookies...")

            cookies = page.context.cookies()
            with open(COOKIES_FILE, "w", encoding="utf-8") as f:
                json.dump(cookies, f, ensure_ascii=False, indent=2)
            print(f"📁 Cookies 已保存到: {COOKIES_FILE}")

            browser.close()

    def publish_article(self, title: str, content: str) -> dict:
        """
        发布文章到知乎专栏
        title: 文章标题
        content: 文章内容（HTML 或纯文本）
        """
        if not COOKIES_FILE.exists():
            return {
                "status": "skip",
                "reason": "未找到 cookies，请先手动登录: python zhihu.py --login",
            }

        playwright_sync = self._ensure_playwright()

        try:
            with playwright_sync() as p:
                browser = p.chromium.launch(headless=self.headless)
                context = browser.new_context()

                # 加载 cookies
                with open(COOKIES_FILE, "r", encoding="utf-8") as f:
                    cookies = json.load(f)
                context.add_cookies(cookies)

                page = context.new_page()

                # 打开知乎创作中心
                print("📝 打开知乎创作中心...")
                page.goto(ZHIHU_CREATOR_URL, wait_until="networkidle")

                # 输入标题
                title_input = page.locator('[placeholder*="请输入标题"]')
                if title_input.count() == 0:
                    title_input = page.locator(".public-DraftStyleDefault-ltr").first
                    if title_input.count() == 0:
                        return {"status": "fail", "reason": "找不到标题输入框，知乎页面可能已改版"}

                # 尝试通过快捷键或输入框写入
                try:
                    title_editor = page.locator('[data-testid="article-title"]').first
                    if title_editor.count() > 0:
                        title_editor.click()
                        time.sleep(0.5)
                        page.keyboard.type(title)
                    else:
                        # 备选：找富文本编辑区
                        editor = page.locator('[role="textbox"]').first
                        editor.click()
                        time.sleep(0.5)
                        page.keyboard.type(title)
                        page.keyboard.press("Enter")
                        time.sleep(0.5)
                        page.keyboard.type(content)
                except Exception as e:
                    return {"status": "fail", "reason": f"输入内容失败: {e}"}

                # 尝试发布
                print("📤 正在发布...")
                publish_btn = page.locator('button:has-text("发布")').first
                if publish_btn.count() > 0:
                    publish_btn.click()
                    time.sleep(3)
                    # 二次确认发布
                    confirm_btn = page.locator('button:has-text("发布")').first
                    if confirm_btn.count() > 0:
                        confirm_btn.click()
                        time.sleep(3)

                print("✅ 知乎发布完成")
                browser.close()
                return {"status": "success"}

        except Exception as e:
            return {"status": "error", "reason": str(e)}


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="知乎文章发布器")
    parser.add_argument("--login", action="store_true", help="手动登录并保存 cookies")
    parser.add_argument("--headless", action="store_true", help="无头模式运行")
    parser.add_argument("--title", type=str, help="文章标题")
    parser.add_argument("--content", type=str, help="文章内容")
    args = parser.parse_args()

    publisher = ZhihuPublisher(headless=not args.login)

    if args.login:
        publisher.login_and_save_cookies()
    elif args.title and args.content:
        result = publisher.publish_article(args.title, args.content)
        print(result)
    else:
        parser.print_help()
