"""
小红书笔记发布 - Playwright 浏览器自动化
小红书反爬机制严格，建议仅作为最后的兜底方案，且使用频率不宜过高。

用法:
  python xiaohongshu.py --login       # 首次登录保存 cookies
  python xiaohongshu.py --title "标题" --content "内容" --images "img1.jpg" "img2.jpg"
"""
import json
import time
from pathlib import Path

COOKIES_FILE = Path(__file__).parent.parent / "xhs_cookies.json"
XHS_CREATOR_URL = "https://creator.xiaohongshu.com/publish/publish"


class XiaohongshuPublisher:
    """小红书发布器"""

    def __init__(self, headless: bool = False):
        # 小红书建议不用 headless，反爬检测更强
        self.headless = headless

    def _ensure_playwright(self):
        try:
            from playwright.sync_api import sync_playwright

            return sync_playwright
        except ImportError:
            print("❌ 需要安装 Playwright: pip install playwright && playwright install chromium")
            raise SystemExit(1)

    def login_and_save_cookies(self):
        """手动扫码登录"""
        playwright_sync = self._ensure_playwright()

        with playwright_sync() as p:
            browser = p.chromium.launch(headless=False)
            page = browser.new_page()
            page.goto("https://creator.xiaohongshu.com")
            print("📱 请扫码登录小红书...")
            print("⏳ 等待登录完成（最多 5 分钟）...")

            page.wait_for_url("**/creator.xiaohongshu.com/**", timeout=300000)
            print("✅ 登录成功！保存 cookies...")

            cookies = page.context.cookies()
            with open(COOKIES_FILE, "w", encoding="utf-8") as f:
                json.dump(cookies, f, ensure_ascii=False, indent=2)
            print(f"📁 Cookies 已保存到: {COOKIES_FILE}")
            browser.close()

    def publish_note(self, title: str, content: str, images: list[str] = None) -> dict:
        """发布图文笔记"""
        if not COOKIES_FILE.exists():
            return {"status": "skip", "reason": "未登录，请先执行: python xiaohongshu.py --login"}

        if not images:
            return {"status": "skip", "reason": "小红书发布必须包含图片"}

        playwright_sync = self._ensure_playwright()

        try:
            with playwright_sync() as p:
                browser = p.chromium.launch(headless=self.headless)
                context = browser.new_context()

                with open(COOKIES_FILE, "r", encoding="utf-8") as f:
                    cookies = json.load(f)
                context.add_cookies(cookies)

                page = context.new_page()
                page.goto(XHS_CREATOR_URL, wait_until="networkidle")
                time.sleep(3)

                # 上传图片
                if images:
                    upload_btn = page.locator('[class*="upload"]').first
                    if upload_btn.count() > 0:
                        upload_btn.click()
                        time.sleep(1)
                        file_input = page.locator('input[type="file"]').first
                        if file_input.count() > 0:
                            file_input.set_input_files(images)
                            time.sleep(3)

                # 输入标题
                title_input = page.locator('[placeholder*="标题"]')
                if title_input.count() > 0:
                    title_input.fill(title)
                    time.sleep(0.5)

                # 输入正文
                content_area = page.locator('[placeholder*="正文"], [placeholder*="内容"]')
                if content_area.count() == 0:
                    content_area = page.locator('[contenteditable="true"]').first
                if content_area.count() > 0:
                    content_area.click()
                    content_area.fill(content)
                    time.sleep(1)

                # 发布按钮
                publish_btn = page.locator('button:has-text("发布")').first
                if publish_btn.count() > 0:
                    publish_btn.click()
                    time.sleep(3)

                print("✅ 小红书发布完成")
                browser.close()
                return {"status": "success"}

        except Exception as e:
            return {"status": "error", "reason": str(e)}


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="小红书笔记发布器")
    parser.add_argument("--login", action="store_true")
    parser.add_argument("--title", type=str)
    parser.add_argument("--content", type=str)
    parser.add_argument("--images", nargs="+", help="图片路径列表")
    args = parser.parse_args()

    publisher = XiaohongshuPublisher()

    if args.login:
        publisher.login_and_save_cookies()
    elif args.title and args.content:
        result = publisher.publish_note(args.title, args.content, args.images)
        print(result)
    else:
        parser.print_help()
