#!/usr/bin/env ruby
# One-shot: adds the iOS WidgetKit extension `PhoneWidgets` (Home and Lock Screen clock)
# and embeds it in App. Run from the repo root: ruby scripts/add-phone-widgets-target.rb
require 'xcodeproj'

PROJECT = File.expand_path('../ios/App/App.xcodeproj', __dir__)
project = Xcodeproj::Project.open(PROJECT)
abort 'PhoneWidgets target already exists; nothing to do.' if project.targets.any? { |t| t.name == 'PhoneWidgets' }
app = project.targets.find { |t| t.name == 'App' } or abort 'App target not found'
wcfg = ->(name) { app.build_configurations.find { |c| c.name == name }.build_settings }

ext = project.new_target(:app_extension, 'PhoneWidgets', :ios, '17.0', nil, :swift)
ext.frameworks_build_phase.files.dup.each do |bf| # drop the pinned Foundation.framework, as for the watch targets
  ref = bf.file_ref
  bf.remove_from_project
  ref&.remove_from_project
end

ext.build_configurations.each do |config|
  w = wcfg.(config.name)
  s = config.build_settings
  s.merge!(
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{w['PRODUCT_BUNDLE_IDENTIFIER']}.widgets",
    'INFOPLIST_FILE' => 'PhoneWidgets/Info.plist',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'INFOPLIST_KEY_CFBundleDisplayName' => 'Aircraft Timer',
    'SDKROOT' => 'iphoneos',
    'IPHONEOS_DEPLOYMENT_TARGET' => '17.0',
    'TARGETED_DEVICE_FAMILY' => '1,2',
    'SKIP_INSTALL' => 'YES',
    'APPLICATION_EXTENSION_API_ONLY' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks'],
    'SWIFT_VERSION' => w['SWIFT_VERSION'],
    'MARKETING_VERSION' => w['MARKETING_VERSION'],
    'CURRENT_PROJECT_VERSION' => w['CURRENT_PROJECT_VERSION'],
    'DEVELOPMENT_TEAM' => '46H3247PAS',
    'CODE_SIGN_STYLE' => 'Automatic',
    'SWIFT_EMIT_LOC_STRINGS' => 'YES',
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS' => config.name == 'Release' ? '' : 'DEBUG',
  )
end
project.root_object.attributes['TargetAttributes'][ext.uuid] = { 'CreatedOnToolsVersion' => '27.2', 'ProvisioningStyle' => 'Automatic' }

group = project.main_group.new_group('PhoneWidgets', 'PhoneWidgets')
ext.source_build_phase.add_file_reference(group.new_reference('Widgets.swift'))
group.new_reference('Info.plist')

app.add_dependency(ext)
embed = project.new(Xcodeproj::Project::Object::PBXCopyFilesBuildPhase)
embed.name = 'Embed Foundation Extensions'
embed.dst_subfolder_spec = '13'
embed.dst_path = ''
embed.build_action_mask = '2147483647'
embed.run_only_for_deployment_postprocessing = '0'
embed.add_file_reference(ext.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
app.build_phases << embed

project.save
puts "Added PhoneWidgets target (#{ext.uuid}), embedded in App."
