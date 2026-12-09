#!/usr/bin/env ruby
# One-shot: adds the watchOS `WatchApp` target (Xcode "Watch App for Existing iOS App" equivalent)
# to ios/App/App.xcodeproj, links the local WatchCore package, embeds it in App, and shares a scheme.
# Run from the repo root: ruby scripts/add-watch-target.rb
require 'xcodeproj'

PROJECT = File.expand_path('../ios/App/App.xcodeproj', __dir__)
project = Xcodeproj::Project.open(PROJECT)
abort 'WatchApp target already exists; nothing to do.' if project.targets.any? { |t| t.name == 'WatchApp' }

app = project.targets.find { |t| t.name == 'App' } or abort 'App target not found'
app_cfg = ->(name) { app.build_configurations.find { |c| c.name == name }.build_settings }

watch = project.new_target(:application, 'WatchApp', :watchos, '10.0', nil, :swift)
# new_target links Foundation.framework from a pinned SDK path; modern templates don't, so drop it.
watch.frameworks_build_phase.files.dup.each do |bf|
  next unless bf.file_ref&.path.to_s.end_with?('Foundation.framework')
  ref = bf.file_ref
  bf.remove_from_project
  ref.remove_from_project
end
fw = project.main_group.children.find { |g| g.display_name == 'Frameworks' }
fw.recursive_children.select { |g| g.is_a?(Xcodeproj::Project::Object::PBXGroup) && g.children.empty? }.each(&:remove_from_project) if fw
fw.remove_from_project if fw && fw.children.empty?
watch.build_configurations.each do |config|
  release = config.name == 'Release'
  companion = app_cfg.(config.name)['PRODUCT_BUNDLE_IDENTIFIER']
  s = config.build_settings
  s.merge!(
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{companion}.watchkitapp",
    'WATCH_COMPANION_ID' => companion,
    'INFOPLIST_KEY_WKCompanionAppBundleIdentifier' => '$(WATCH_COMPANION_ID)',
    'INFOPLIST_KEY_CFBundleDisplayName' => 'Aircraft Timer',
    'INFOPLIST_KEY_UISupportedInterfaceOrientations' => 'UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'SDKROOT' => 'watchos',
    'WATCHOS_DEPLOYMENT_TARGET' => '10.0',
    'TARGETED_DEVICE_FAMILY' => '4',
    'SKIP_INSTALL' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks'],
    'SWIFT_VERSION' => app_cfg.(config.name)['SWIFT_VERSION'],
    'MARKETING_VERSION' => app_cfg.(config.name)['MARKETING_VERSION'],
    'CURRENT_PROJECT_VERSION' => app_cfg.(config.name)['CURRENT_PROJECT_VERSION'],
    'DEVELOPMENT_TEAM' => '46H3247PAS',
    'CODE_SIGN_STYLE' => 'Automatic',
    'SWIFT_EMIT_LOC_STRINGS' => 'YES',
    'ENABLE_PREVIEWS' => 'YES',
  )
  s.delete('ASSETCATALOG_COMPILER_APPICON_NAME') # no asset catalog yet
  s.delete('ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME')
  s['SWIFT_ACTIVE_COMPILATION_CONDITIONS'] = release ? '' : 'DEBUG'
end
project.root_object.attributes['TargetAttributes'][watch.uuid] = { 'CreatedOnToolsVersion' => '27.2', 'ProvisioningStyle' => 'Automatic' }

# Sources + resources in ios/App/WatchApp
group = project.main_group.new_group('WatchApp', 'WatchApp')
%w[WatchApp.swift WatchSettings.swift].each { |f| watch.source_build_phase.add_file_reference(group.new_reference(f)) }
watch.resources_build_phase.add_file_reference(group.new_reference('PrivacyInfo.xcprivacy'))

# Local package ../WatchCore (relative to ios/App), same shape as CapApp-SPM
pkg = project.new(Xcodeproj::Project::Object::XCLocalSwiftPackageReference)
pkg.relative_path = '../WatchCore'
project.root_object.package_references << pkg
dep = project.new(Xcodeproj::Project::Object::XCSwiftPackageProductDependency)
dep.package = pkg
dep.product_name = 'WatchCore'
watch.package_product_dependencies << dep
build_file = project.new(Xcodeproj::Project::Object::PBXBuildFile)
build_file.product_ref = dep
watch.frameworks_build_phase.files << build_file

# Embed the watch app in the iOS app
app.add_dependency(watch)
embed = project.new(Xcodeproj::Project::Object::PBXCopyFilesBuildPhase)
embed.name = 'Embed Watch Content'
embed.dst_subfolder_spec = '16'
embed.dst_path = '$(CONTENTS_FOLDER_PATH)/Watch'
embed.build_action_mask = '2147483647'
embed.run_only_for_deployment_postprocessing = '0'
embed.add_file_reference(watch.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
app.build_phases << embed

project.save

scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(watch, nil, launch_target: true)
scheme.save_as(PROJECT, 'WatchApp', true)
puts "Added WatchApp target (#{watch.uuid}) and shared scheme."
