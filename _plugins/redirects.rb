# Builds static redirect pages for old Shopify URLs listed in _data/redirects.yml.
#
# Each old path becomes <path>/index.html containing a 0-second meta refresh, a
# canonical link to the new page, a noindex robots tag, and a JS replace().
# The pages are standalone HTML (not Jekyll pages), so they don't use the site
# layout, don't load GoatCounter, and don't show up in sitemap.xml.
require "cgi"

module PrinceMartinRedirects
  class Generator < Jekyll::Generator
    safe true
    priority :lowest

    def generate(site)
      data = site.data["redirects"]
      return unless data

      map = {}
      collections = Array(data["collections"])
      (data["products"] || {}).each do |slug, target|
        map["/products/#{slug}"] = target
        collections.each { |c| map["/collections/#{c}/products/#{slug}"] = target }
      end
      (data["paths"] || {}).each { |from, target| map[from.sub(%r{/+$}, "")] = target }

      # Existing pages by directory URL (e.g. "/products/prince-martin-wins-his-sword/").
      page_dirs = site.pages.map { |pg| pg.url.sub(/index\.html\z/, "") }
      static_paths = site.static_files.map { |f| "/#{f.relative_path}" }
      map.each do |from, target|
        out = "#{from.sub(%r{\A/}, "")}/index.html"
        if page_dirs.include?("#{from}/") || static_paths.include?(from)
          Jekyll.logger.debug "Redirects:", "skipping #{from}; a real page exists there"
          next
        end
        unless target_exists?(site, target)
          raise Jekyll::Errors::FatalException, "Redirect #{from} -> #{target}: target page does not exist"
        end
        site.static_files << RedirectFile.new(site, from, target, out)
      end
    end

    private

    def target_exists?(site, target)
      return true if target == "/"
      path = target.sub(%r{\A/}, "")
      site.pages.any? { |p| p.url == target || p.url == "/#{path}" } ||
        site.static_files.any? { |f| "/#{f.relative_path}" == target }
    end
  end

  class RedirectFile < Jekyll::StaticFile
    def initialize(site, from, target, out)
      dir = File.dirname(out)
      super(site, site.source, dir == "." ? "" : dir, File.basename(out))
      @from = from
      @target = target
      @out = out
    end

    def write(dest)
      dest_path = destination(dest)
      FileUtils.mkdir_p(File.dirname(dest_path))
      File.write(dest_path, html)
      true
    end

    def modified?
      true
    end

    private

    def html
      base = @site.config["url"].to_s.chomp("/") + @site.config["baseurl"].to_s
      abs = CGI.escapeHTML(base + @target)
      rel = CGI.escapeHTML(@target)
      js  = @target.to_json
      <<~HTML
        <!doctype html>
        <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Redirecting… | #{CGI.escapeHTML(@site.config["title"].to_s)}</title>
          <meta name="robots" content="noindex">
          <link rel="canonical" href="#{abs}">
          <meta http-equiv="refresh" content="0; url=#{rel}">
          <script>window.location.replace(#{js} + window.location.hash);</script>
        </head>
        <body>
          <p>This page has moved. <a href="#{rel}">Continue to the new page</a>.</p>
        </body>
        </html>
      HTML
    end
  end
end
